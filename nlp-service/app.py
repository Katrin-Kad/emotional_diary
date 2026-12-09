import asyncio
import os
import sys
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

from gigachat import GigaChatBackend

# Maps model output labels to our emotion names
LABEL_MAP = {
    "нейтральный":   "нейтральный",
    "нейтральность": "нейтральный",
    "neutral":       "нейтральный",
    "счастье":       "счастье",
    "радость":       "счастье",
    "joy":           "счастье",
    "happiness":     "счастье",
    "грусть":        "грусть",
    "печаль":        "грусть",
    "sadness":       "грусть",
    "grief":         "грусть",
    "энтузиазм":     "энтузиазм",
    "enthusiasm":    "энтузиазм",
    "страх":         "страх",
    "тревога":       "страх",
    "fear":          "страх",
    "anxiety":       "страх",
    "гнев":          "гнев",
    "злость":        "гнев",
    "anger":         "гнев",
    "отвращение":    "отвращение",
    "disgust":       "отвращение",
}

class AniemoreBackend:
    model = "Aniemore/rubert-large-emotion-russian-cedr-m7"

    def __init__(self):
        from transformers import pipeline

        self.classifier = pipeline(
            "text-classification",
            model=self.model,
            token=os.getenv("HF_TOKEN") or None,
            top_k=None,
        )
        self.max_length = min(
            self.classifier.tokenizer.model_max_length,
            self.classifier.model.config.max_position_embeddings,
        )

    def analyze(self, text: str) -> dict[str, float]:
        result = self.classifier(text, truncation=True, max_length=self.max_length)
        labels = result[0] if isinstance(result[0], list) else result
        scores = {LABEL_MAP[item["label"].lower()]: item["score"] for item in labels}
        if scores.keys() != set(LABEL_MAP.values()):
            raise ValueError("Unexpected emotion labels")
        return scores


BACKENDS = {
    "aniemore": AniemoreBackend,
    "gigachat": lambda: GigaChatBackend(set(LABEL_MAP.values())),
}
backend_name = os.getenv("NLP_BACKEND", "gigachat")
if backend_name not in BACKENDS:
    sys.exit("FATAL: Unsupported NLP_BACKEND. Available backends: " + ", ".join(BACKENDS))

try:
    backend = BACKENDS[backend_name]()
except Exception as e:
    sys.exit(f"FATAL: Could not load model: {e}")


async def keep_model_ready():
    while True:
        await run_in_threadpool(backend.warm_up)
        await asyncio.sleep(10)


@asynccontextmanager
async def lifespan(_app):
    if not isinstance(backend, GigaChatBackend):
        yield
        return

    warmer = asyncio.create_task(keep_model_ready())
    try:
        yield
    finally:
        warmer.cancel()
        with suppress(asyncio.CancelledError):
            await warmer


app = FastAPI(title="NLP Emotion Service", lifespan=lifespan)


@app.exception_handler(RequestValidationError)
async def invalid_request(_request, _error):
    return JSONResponse(status_code=422, content={"detail": "Invalid request"})


class AnalyzeRequest(BaseModel):
    text: str


@app.post("/analyze")
async def analyze(req: AnalyzeRequest):
    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Text is required")

    try:
        result = await run_in_threadpool(backend.analyze, req.text)
        if isinstance(result, str):
            return {"emotion": result, "score": None, "scores": None, "top3": [], "model": backend.model}

        raw_scores = result
        total = sum(raw_scores.values())
        if not total > 0 or any(not 0 <= score <= 1 for score in raw_scores.values()):
            raise ValueError("Invalid emotion scores")
    except Exception:
        raise HTTPException(status_code=503, detail="NLP analysis unavailable") from None

    # Normalize the independent scores for comparison, preserving the legacy score.
    scores = {emotion: score / total for emotion, score in raw_scores.items()}
    ranked = sorted(scores, key=scores.__getitem__, reverse=True)
    emotion = ranked[0]
    return {
        "emotion": emotion,
        "score": round(raw_scores[emotion], 2),
        "scores": scores,
        "top3": [{"emotion": label, "score": scores[label]} for label in ranked[:3]],
        "model": backend.model,
    }


@app.get("/health")
async def health():
    if isinstance(backend, GigaChatBackend) and not backend.ready:
        raise HTTPException(status_code=503, detail="NLP model is warming up")
    return {"status": "ok", "model": backend.model}
