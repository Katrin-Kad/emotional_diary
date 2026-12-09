# Сервис NLP. Проверяем метки, нормализацию оценок, ограничение длины и ответ при сбое модели.
import asyncio
import importlib.util
import json
import sys
from pathlib import Path
from types import ModuleType
from unittest.mock import Mock

import pytest
from fastapi import HTTPException


MODEL = "Aniemore/rubert-large-emotion-russian-cedr-m7"
LABELS = {
    "neutral": "нейтральный",
    "joy": "счастье",
    "печаль": "грусть",
    "enthusiasm": "энтузиазм",
    "тревога": "страх",
    "anger": "гнев",
    "disgust": "отвращение",
}


def load_app(monkeypatch, backend_name):
    transformers = ModuleType("transformers")
    classifier = Mock()
    classifier.tokenizer.model_max_length = 10**30
    classifier.model.config.max_position_embeddings = 512
    transformers.pipeline = Mock(return_value=classifier)
    spec = importlib.util.spec_from_file_location(
        "nlp_app_for_tests", Path(__file__).resolve().parents[2] / "nlp-service" / "app.py"
    )
    module = importlib.util.module_from_spec(spec)
    monkeypatch.setitem(sys.modules, "transformers", transformers)
    if backend_name is None:
        monkeypatch.delenv("NLP_BACKEND", raising=False)
    else:
        monkeypatch.setenv("NLP_BACKEND", backend_name)
    spec.loader.exec_module(module)
    if backend_name == "gigachat":
        transformers.pipeline.assert_not_called()
    else:
        assert transformers.pipeline.call_args.kwargs["top_k"] is None
    return module, classifier


@pytest.fixture
def nlp_app(monkeypatch):
    module, classifier = load_app(monkeypatch, None)
    classifier.return_value = [
        {"label": label, "score": score}
        for label, score in zip(LABELS, [0.2, 0.3, 0.8, 0.09, 0.1, 0.05, 0.06])
    ]
    return module, classifier


@pytest.mark.parametrize(("label", "emotion"), LABELS.items())
def test_analyze_maps_model_label(nlp_app, label, emotion):
    # Метка модели переводится в идентификатор эмоции приложения.
    module, classifier = nlp_app
    classifier.return_value = [
        [
            {"label": item, "score": 0.9123 if item == label else 0.02}
            for item in LABELS
        ]
    ]

    result = asyncio.run(module.analyze(module.AnalyzeRequest(text="Тестовая фраза")))

    assert result["emotion"] == emotion
    assert result["score"] == 0.91


def test_analyze_returns_seven_normalized_scores_and_ranked_top3(nlp_app):
    # Ответ содержит семь оценок с суммой 1 и три эмоции по убыванию оценки.
    module, _ = nlp_app

    result = asyncio.run(module.analyze(module.AnalyzeRequest(text="Тестовая фраза")))

    scores = result["scores"]
    assert scores.keys() == set(LABELS.values())
    assert sum(scores.values()) == pytest.approx(1)
    assert result["top3"] == [
        {"emotion": emotion, "score": pytest.approx(raw_score / 1.6)}
        for emotion, raw_score in [("грусть", 0.8), ("счастье", 0.3), ("нейтральный", 0.2)]
    ]
    assert result["model"] == MODEL


def test_analyze_truncates_long_text_to_model_limit(nlp_app):
    # Длинная запись обрезается до лимита модели перед анализом.
    module, classifier = nlp_app
    labels = classifier.return_value
    text = "слово " * 1666 + "тест"
    assert len(text) == 10_000

    def classify(text, *, truncation=False, max_length=None):
        tokens = text.split()
        if truncation:
            tokens = tokens[:max_length]
        assert len(tokens) <= 512
        return labels

    classifier.side_effect = classify
    result = asyncio.run(module.analyze(module.AnalyzeRequest(text=text)))

    assert result["emotion"] == "грусть"
    classifier.assert_called_once_with(text, truncation=True, max_length=512)


def test_health_names_selected_model(monkeypatch):
    # Проверка состояния показывает, какая модель запущена.
    module, _ = load_app(monkeypatch, "aniemore")

    assert asyncio.run(module.health()) == {"status": "ok", "model": MODEL}


def test_unknown_backend_fails_at_startup(monkeypatch):
    # Неизвестный вариант модели останавливает запуск сервиса.
    with pytest.raises(SystemExit, match="Unsupported NLP_BACKEND"):
        load_app(monkeypatch, "unknown")


def test_analysis_failure_hides_diary_text(nlp_app):
    # Ошибка анализа не раскрывает текст записи.
    module, classifier = nlp_app
    text = "Синтетическая запись"
    classifier.side_effect = RuntimeError(text)

    with pytest.raises(HTTPException) as error:
        asyncio.run(module.analyze(module.AnalyzeRequest(text=text)))

    assert error.value.status_code == 503
    assert error.value.detail == "NLP analysis unavailable"


def test_gigachat_requires_warm_up_and_returns_a_label_without_scores(monkeypatch):
    # Пока модель прогревается, дневник получает 503. После прогрева приходит одна догадка.
    module, _ = load_app(monkeypatch, "gigachat")
    upstream = Mock(side_effect=[
        {"models": []},
        {"done": True, "message": {"content": '{"emotion": "счастье"}'}},
        {"done": True, "message": {"content": '{"emotion": "грусть"}'}},
    ])
    monkeypatch.setattr(module.backend, "request", upstream)

    with pytest.raises(HTTPException) as unavailable:
        asyncio.run(module.health())
    assert unavailable.value.status_code == 503

    module.backend.warm_up()
    result = asyncio.run(module.analyze(module.AnalyzeRequest(text="Синтетическая запись")))

    assert asyncio.run(module.health())["model"] == module.backend.model
    assert result == {
        "emotion": "грусть", "score": None, "scores": None, "top3": [],
        "model": module.backend.model,
    }
    assert upstream.call_args_list[1].args[1]["keep_alive"] == -1
    assert upstream.call_args_list[2].args[1]["format"]["properties"]["emotion"]["enum"] == sorted(LABELS.values())


def test_gigachat_rejects_unknown_labels_without_exposing_response(monkeypatch):
    # Некорректный вывод модели считается сбоем, текст из него не возвращается.
    module, _ = load_app(monkeypatch, "gigachat")
    module.backend.ready = True
    upstream = Mock(return_value={
        "done": True, "message": {"content": '{"emotion": "Неизвестная метка"}'},
    })
    monkeypatch.setattr(module.backend, "request", upstream)

    with pytest.raises(HTTPException) as unavailable:
        asyncio.run(module.analyze(module.AnalyzeRequest(text="Синтетическая запись")))

    assert unavailable.value.status_code == 503
    assert unavailable.value.detail == "NLP analysis unavailable"


def test_gigachat_does_not_queue_an_extra_request(monkeypatch):
    # Пока модель отвечает на первую запись, вторая может быть сохранена без догадки.
    module, _ = load_app(monkeypatch, "gigachat")
    module.backend.ready = True
    upstream = Mock()
    monkeypatch.setattr(module.backend, "request", upstream)

    with module.backend.lock, pytest.raises(HTTPException) as unavailable:
        asyncio.run(module.analyze(module.AnalyzeRequest(text="Синтетическая запись")))

    assert unavailable.value.status_code == 503
    upstream.assert_not_called()

def test_invalid_request_does_not_repeat_input(nlp_app):
    # Ошибка формата не возвращает текст или значения полей записи.
    module, _ = nlp_app
    messages = []
    body = b'{"text":{"literal":"synthetic-private-marker"}}'
    scope = {
        "type": "http", "method": "POST", "path": "/analyze",
        "headers": [(b"content-type", b"application/json")],
        "query_string": b"", "scheme": "http",
    }

    async def receive():
        return {"type": "http.request", "body": body, "more_body": False}

    async def send(message):
        messages.append(message)

    asyncio.run(module.app(scope, receive, send))

    assert messages[0]["status"] == 422
    assert json.loads(messages[1]["body"]) == {"detail": "Invalid request"}
