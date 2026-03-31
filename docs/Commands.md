docker compose -f docker-compose.dev.yml up -d

go run cmd/api/main.go

uv run uvicorn main:app --port 9008 --reload
