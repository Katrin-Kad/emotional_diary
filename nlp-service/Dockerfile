FROM python:3.11-slim AS runtime
WORKDIR /app
COPY requirements-runtime.txt .
RUN pip install --no-cache-dir -r requirements-runtime.txt
COPY app.py gigachat.py model.txt ./

EXPOSE 8000
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]

FROM runtime AS aniemore
ENV NLP_BACKEND=aniemore
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Скачиваем модель во время сборки, чтобы не делать это при каждом старте.
RUN python - <<'PYTHON'
from transformers import pipeline
pipeline(
    "text-classification",
    model="Aniemore/rubert-large-emotion-russian-cedr-m7",
    top_k=None,
)
PYTHON

FROM runtime AS gigachat
ENV NLP_BACKEND=gigachat
