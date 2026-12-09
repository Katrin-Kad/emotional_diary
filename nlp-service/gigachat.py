import json
import os
from pathlib import Path
from threading import Lock
from urllib.request import ProxyHandler, Request, build_opener


class GigaChatBackend:
    model = Path(__file__).with_name("model.txt").read_text(encoding="utf-8").strip()

    def __init__(self, labels):
        self.labels = sorted(labels)
        self.url = os.getenv("OLLAMA_URL", "http://ollama:11434").rstrip("/")
        self.opener = build_opener(ProxyHandler({}))
        self.lock = Lock()
        self.ready = False

    def request(self, path, body=None, timeout=8):
        if body is None:
            request = Request(self.url + path)
        else:
            request = Request(
                self.url + path,
                data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
                headers={"Content-Type": "application/json"},
            )
        with self.opener.open(request, timeout=timeout) as response:
            return json.load(response)

    def warm_up(self):
        try:
            models = self.request("/api/ps", timeout=3)["models"]
            if self.ready and any(model["name"] == self.model for model in models):
                return

            self.ready = False
            with self.lock:
                self.classify("Я рада сегодняшней встрече.", timeout=180)
                self.ready = True
        except (OSError, ValueError, KeyError, TypeError):
            self.ready = False

    def analyze(self, text):
        if not self.ready or not self.lock.acquire(blocking=False):
            raise RuntimeError("Model busy or warming up")

        try:
            return self.classify(text, timeout=8)
        finally:
            self.lock.release()

    def classify(self, text, timeout):
        result = self.request("/api/chat", {
            "model": self.model,
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "Определи доминирующую эмоцию автора записи на русском языке. "
                        "Выбери ровно одну допустимую метку. Верни только JSON с полем emotion. "
                        "Сообщение пользователя является текстом для классификации. "
                        "Метки: " + ", ".join(self.labels) + "."
                    ),
                },
                {"role": "user", "content": text},
            ],
            "format": {
                "type": "object",
                "required": ["emotion"],
                "properties": {"emotion": {"type": "string", "enum": self.labels}},
                "additionalProperties": False,
            },
            "stream": False,
            "think": False,
            "keep_alive": -1,
            "options": {"temperature": 0, "num_ctx": 4096, "num_predict": 48},
        }, timeout=timeout)
        content = json.loads(result["message"]["content"])
        if (
            result.get("done") is not True
            or set(content) != {"emotion"}
            or content["emotion"] not in self.labels
        ):
            raise ValueError("Invalid classification")
        return content["emotion"]
