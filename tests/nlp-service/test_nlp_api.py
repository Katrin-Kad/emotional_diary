# Сервис NLP. Проверяем метки, нормализацию оценок, ограничение длины и ответ при сбое модели.
import asyncio
import importlib.util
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
