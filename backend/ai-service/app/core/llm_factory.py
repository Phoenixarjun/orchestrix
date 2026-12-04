import dspy
from app.core.config import settings

class LLMFactory:
    """
    Universal LLM Router using LiteLLM prefixes for DSPy.
    Open for extension, closed for modification.
    """
    
    @staticmethod
    def get_model(provider: str, model_name: str, temperature: float = 0.0, max_tokens: int = 1000) -> dspy.LM:
        provider = provider.lower()
        
        if provider == "groq":
            return dspy.LM(
                model=f"groq/{model_name}",  # The crucial LiteLLM prefix
                api_key=settings.GROQ_API_KEY,
                temperature=temperature,
                max_tokens=max_tokens
            )
            
        elif provider == "openrouter":
            return dspy.LM(
                model=f"openrouter/{model_name}",
                api_key=settings.OPENROUTER_API_KEY,
                temperature=temperature,
                max_tokens=max_tokens,
                # OpenRouter attribution headers
                extra_headers={"HTTP-Referer": "http://localhost:8000", "X-Title": "Orchestrix AI"}
            )
            
        elif provider == "nvidia":
            return dspy.LM(
                model=f"nvidia_nim/{model_name}", # Nvidia requires 'nvidia_nim/'
                api_key=settings.NVIDIA_API_KEY,
                temperature=temperature,
                max_tokens=max_tokens
            )
            
        else:
            raise ValueError(f"Unsupported LLM provider: {provider}")

from langchain_nvidia_ai_endpoints import NVIDIAEmbeddings

class EmbeddingFactory:
    """
    Centralized factory for dispensing embedding models to maintain DRY.
    """
    
    @staticmethod
    def get_embeddings(provider: str = "nvidia", model_name: str = "nvidia/nemotron-3.5-embed-1b"):
        if provider.lower() == "nvidia":
            kwargs = {
                "model": model_name,
                "nvidia_api_key": settings.NVIDIA_API_KEY,
                "truncate": "END",
            }
            if model_name == "nvidia/nemotron-3.5-embed-1b":
                kwargs["dimensions"] = 1024
            return NVIDIAEmbeddings(**kwargs)
        else:
            raise ValueError(f"Unsupported Embedding provider: {provider}")