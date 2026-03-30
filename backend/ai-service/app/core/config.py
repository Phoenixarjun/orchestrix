from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    """
    Enterprise Application Settings.
    Strictly validates required environment variables on startup.
    """
    # LLM Providers
    GROQ_API_KEY: str
    OPENROUTER_API_KEY: str
    NVIDIA_API_KEY: str

    # Observability
    LANGFUSE_PUBLIC_KEY: str
    LANGFUSE_SECRET_KEY: str
    LANGFUSE_HOST: str

    # API Configuration
    PROJECT_NAME: str = "Orchestrix AI Orchestrator"
    DEBUG: bool = False
    GATEWAY_URL: str
    DISCOVERY_API_URL: str

    # Database Configuration
    DATABASE_URL: str

    # Cache Configuration
    REDIS_URL: str

    # Kafka Configuration
    KAFKA_BROKER_URL: str
    KAFKA_CATALOG_TOPIC: str
    KAFKA_CONSUMER_GROUP: str

    # Force Pydantic to read your specific local file
    model_config = SettingsConfigDict(
        env_file=".env.local",
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()