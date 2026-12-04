import pytest
from unittest.mock import patch, MagicMock

from app.core import llm_factory


class TestLLMFactory:
    """LLM Factory Tests - LF-001 through LF-004"""

    @patch("app.core.llm_factory.dspy.LM")
    def test_lf_001_get_model_groq(self, mock_dspy_lm):
        mock_dspy_lm.return_value = MagicMock()

        result = llm_factory.LLMFactory.get_model("groq", "llama3-8b-8192")

        mock_dspy_lm.assert_called_once()
        call_kwargs = mock_dspy_lm.call_args.kwargs
        assert "groq/llama3-8b-8192" in call_kwargs.get("model", "")
        assert call_kwargs.get("temperature") == 0.0
        assert call_kwargs.get("max_tokens") == 1000

    @patch("app.core.llm_factory.dspy.LM")
    def test_lf_002_get_model_openrouter(self, mock_dspy_lm):
        mock_dspy_lm.return_value = MagicMock()

        result = llm_factory.LLMFactory.get_model("openrouter", "gpt-4o-mini")

        mock_dspy_lm.assert_called_once()
        call_kwargs = mock_dspy_lm.call_args.kwargs
        assert "openrouter" in call_kwargs.get("model", "")
        assert "HTTP-Referer" in call_kwargs.get("extra_headers", {})
        assert call_kwargs.get("temperature") == 0.0

    @patch("app.core.llm_factory.dspy.LM")
    def test_lf_003_get_model_nvidia(self, mock_dspy_lm):
        mock_dspy_lm.return_value = MagicMock()

        result = llm_factory.LLMFactory.get_model("nvidia", "meta/llama3-8b-instruct")

        mock_dspy_lm.assert_called_once()
        call_kwargs = mock_dspy_lm.call_args.kwargs
        assert "nvidia_nim" in call_kwargs.get("model", "")
        assert call_kwargs.get("temperature") == 0.0

    def test_lf_004_unsupported_provider_raises_value_error(self):
        with pytest.raises(ValueError) as exc_info:
            llm_factory.LLMFactory.get_model("unsupported_provider", "some-model")

        assert "Unsupported LLM provider" in str(exc_info.value)


class TestEmbeddingFactory:
    """Embedding Factory Tests - EF-001 through EF-002"""

    def test_ef_001_get_embeddings_nvidia(self):
        with patch("app.core.llm_factory.NVIDIAEmbeddings") as mock_nvidia:
            mock_nvidia.return_value = MagicMock()
            result = llm_factory.EmbeddingFactory.get_embeddings("nvidia")

            mock_nvidia.assert_called_once()
            call_kwargs = mock_nvidia.call_args.kwargs
            assert "nvidia/nemotron-3.5-embed-1b" in call_kwargs.get("model", "")
            assert "truncate" in call_kwargs
            assert call_kwargs.get("truncate") == "END"

    def test_ef_002_unsupported_embedding_provider_raises_value_error(self):
        with pytest.raises(ValueError) as exc_info:
            llm_factory.EmbeddingFactory.get_embeddings("unsupported_provider")

        assert "Unsupported Embedding provider" in str(exc_info.value)
