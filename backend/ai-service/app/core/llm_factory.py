from langchain_core.language_models.chat_models import BaseChatModel
from langchain_groq import ChatGroq
from langchain_openai import ChatOpenAI
from langchain_nvidia_ai_endpoints import ChatNVIDIA
from app.core.config import settings

class LLMFactory:
    """
    Factory pattern for instantiating LLMs. 
    Enforces the Open-Closed Principle for adding new model providers.
    """
    
    @staticmethod
    def get_model(provider: str, model_name: str, temperature: float = 0.0) -> BaseChatModel:
        provider = provider.lower()
        
        if provider == "groq":
            return ChatGroq(
                api_key=settings.GROQ_API_KEY,
                model_name=model_name,
                temperature=temperature
            )
            
        elif provider == "openrouter":
            # OpenRouter is 100% compatible with the OpenAI SDK
            return ChatOpenAI(
                api_key=settings.OPENROUTER_API_KEY,
                base_url="https://openrouter.ai/api/v1",
                model_name=model_name,
                temperature=temperature
            )
            
        elif provider == "nvidia":
            return ChatNVIDIA(
                nvidia_api_key=settings.NVIDIA_API_KEY,
                model=model_name,
                temperature=temperature
            )
            
        else:
            raise ValueError(f"Unsupported LLM provider: {provider}")