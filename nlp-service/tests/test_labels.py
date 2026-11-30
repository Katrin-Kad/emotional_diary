import asyncio
import importlib.util
import sys
from pathlib import Path
from types import ModuleType
from unittest.mock import Mock

import pytest


@pytest.fixture(scope="module")
def nlp_app():
    transformers = ModuleType("transformers")
    classifier = Mock()
    transformers.pipeline = Mock(return_value=classifier)
    spec = importlib.util.spec_from_file_location(
        "nlp_app_for_tests", Path(__file__).resolve().parents[1] / "app.py"
    )
    module = importlib.util.module_from_spec(spec)
    with pytest.MonkeyPatch.context() as monkeypatch:
        monkeypatch.setitem(sys.modules, "transformers", transformers)
        spec.loader.exec_module(module)
    return module, classifier


@pytest.mark.parametrize(
    ("label", "emotion"),
    [
        ("neutral", "нейтральный"),
        ("joy", "счастье"),
        ("печаль", "грусть"),
        ("enthusiasm", "энтузиазм"),
        ("тревога", "страх"),
        ("anger", "гнев"),
        ("disgust", "отвращение"),
    ],
)
def test_analyze_maps_model_label(nlp_app, label, emotion):
    module, classifier = nlp_app
    classifier.return_value = [[{"label": label, "score": 0.9123}]]

    assert module.LABEL_MAP[label] == emotion
    result = asyncio.run(module.analyze(module.AnalyzeRequest(text="Тестовая фраза")))
    assert result == {"emotion": emotion, "score": 0.91}
