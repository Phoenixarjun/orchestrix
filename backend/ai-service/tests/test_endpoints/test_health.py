"""Tests for the /health endpoint."""

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_health_returns_online_status(client: AsyncClient):
    """
    H-001: Verify /health returns 200 with status 'online'.
    """
    response = await client.get("/health")

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "online"


@pytest.mark.asyncio
async def test_health_contains_service_name(client: AsyncClient):
    """
    H-002: Verify /health returns the correct service name.
    """
    response = await client.get("/health")

    assert response.status_code == 200
    data = response.json()
    assert data["service"] == "orchestrix-ai"


@pytest.mark.asyncio
async def test_health_lists_loaded_providers(client: AsyncClient):
    """
    H-003: Verify /health lists all three loaded LLM providers.
    """
    response = await client.get("/health")

    assert response.status_code == 200
    data = response.json()

    assert "providers_loaded" in data
    providers = data["providers_loaded"]

    assert isinstance(providers, list)
    assert len(providers) == 3
    assert "groq" in providers
    assert "openrouter" in providers
    assert "nvidia" in providers
