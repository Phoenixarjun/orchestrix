# =============================================================================
# Stage 1: Builder - Build the Go binary
# =============================================================================
FROM golang:alpine AS builder

RUN apk add --no-cache ca-certificates gcc musl-dev

WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=linux go build -o engagement-service ./cmd/api/main.go


# =============================================================================
# Stage 2: Runner - Minimal runtime
# =============================================================================
FROM alpine:latest

RUN apk add --no-cache ca-certificates

WORKDIR /app

COPY --from=builder /app/engagement-service .

EXPOSE 9009

ENTRYPOINT ["./engagement-service"]
