from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    APP_ENV: str = "dev"
    DATABASE_URL: str = "postgresql+asyncpg://payment:payment@localhost:5432/atlasminds_payment"
    JWT_PUBLIC_KEY_PATH: str = "/run/secrets/public.pem"
    JWT_ISSUER: str = "http://localhost:8081"
    JWT_AUDIENCE: str = "atlasminds"
    JWT_ALGORITHM: str = "RS256"
    MONOLITH_BASE_URL: str = "http://modular-monolith:8090"
    ASSESSMENT_BASE_URL: str = "http://assessment:8000"
    INTERNAL_SERVICE_TOKEN: str = ""
    MOCK_PAYMENT_GATEWAY_ENABLED: bool = False
    IKC_TERMINAL_ID: str = ""
    IKC_ACCEPTOR_ID: str = ""
    IKC_PASS_PHRASE: str = ""
    IKC_PUBLIC_KEY_PEM: str = ""
    IKC_PUBLIC_KEY_PATH: str = ""
    IKC_CALLBACK_URL: str = ""
    IKC_RETURN_URL: str = ""


settings = Settings()
