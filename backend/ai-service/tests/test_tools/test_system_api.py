import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, MagicMock, patch
from httpx import RequestError, TimeoutException

from app.tools.system_api import SystemAPI


class TestSystemAPI:
    """System API Tests - SA-001 through SA-017"""

    @pytest.mark.asyncio
    @patch("app.tools.system_api.httpx.AsyncClient")
    async def test_sa_001_get_order_status_success(self, mock_client_class):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"status": "SHIPPED", "totalAmount": 1299.99}

        mock_client = AsyncMock()
        mock_client.get = AsyncMock(return_value=mock_response)
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=None)
        mock_client_class.return_value = mock_client

        payload = {"order_id": "ORD-001"}
        result = await SystemAPI.get_order_status(payload, "user-123", "ROLE_CUSTOMER")

        assert "SHIPPED" in result
        assert "$1299.99" in result
        mock_client.get.assert_called_once()

    @pytest.mark.asyncio
    @patch("app.tools.system_api.httpx.AsyncClient")
    async def test_sa_002_get_order_status_not_found(self, mock_client_class):
        mock_response = MagicMock()
        mock_response.status_code = 404
        mock_response.text = "Not Found"

        mock_client = AsyncMock()
        mock_client.get = AsyncMock(return_value=mock_response)
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=None)
        mock_client_class.return_value = mock_client

        payload = {"order_id": "ORD-999"}
        result = await SystemAPI.get_order_status(payload, "user-123", "ROLE_CUSTOMER")

        assert "couldn't find" in result.lower() or "not found" in result.lower()

    @pytest.mark.asyncio
    @patch("app.tools.system_api.httpx.AsyncClient")
    async def test_sa_003_get_order_status_forbidden(self, mock_client_class):
        mock_response = MagicMock()
        mock_response.status_code = 403

        mock_client = AsyncMock()
        mock_client.get = AsyncMock(return_value=mock_response)
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=None)
        mock_client_class.return_value = mock_client

        payload = {"order_id": "ORD-001"}
        result = await SystemAPI.get_order_status(payload, "user-123", "ROLE_CUSTOMER")

        assert "permission" in result.lower() or "security" in result.lower()

    @pytest.mark.asyncio
    @patch("app.tools.system_api.httpx.AsyncClient")
    async def test_sa_004_get_order_status_network_error(self, mock_client_class):
        mock_client = AsyncMock()
        mock_client.get = AsyncMock(side_effect=RequestError("Connection failed"))
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=None)
        mock_client_class.return_value = mock_client

        payload = {"order_id": "ORD-001"}
        result = await SystemAPI.get_order_status(payload, "user-123", "ROLE_CUSTOMER")

        assert (
            "trouble connecting" in result.lower()
            or "internal systems" in result.lower()
        )

    @pytest.mark.asyncio
    @patch("app.tools.system_api.httpx.AsyncClient")
    async def test_sa_005_get_order_status_timeout(self, mock_client_class):
        mock_client = AsyncMock()
        mock_client.get = AsyncMock(side_effect=TimeoutException("Timeout"))
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=None)
        mock_client_class.return_value = mock_client

        payload = {"order_id": "ORD-001"}
        result = await SystemAPI.get_order_status(payload, "user-123", "ROLE_CUSTOMER")

        assert (
            "trouble connecting" in result.lower()
            or "internal systems" in result.lower()
        )

    @pytest.mark.asyncio
    async def test_sa_006_get_order_status_missing_order_id(self):
        payload = {}
        result = await SystemAPI.get_order_status(payload, "user-123", "ROLE_CUSTOMER")

        assert "need an order" in result.lower() and "id" in result.lower()

    @pytest.mark.asyncio
    @patch("app.tools.system_api.httpx.AsyncClient")
    async def test_sa_007_escalate_ticket_success(self, mock_client_class):
        mock_response = MagicMock()
        mock_response.status_code = 200

        mock_client = AsyncMock()
        mock_client.post = AsyncMock(return_value=mock_response)
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=None)
        mock_client_class.return_value = mock_client

        payload = {"ticket_id": "TKT-001", "reason": "Test escalation"}
        result = await SystemAPI.escalate_ticket(payload, "user-123", "ROLE_CUSTOMER")

        assert "escalated" in result.lower() or "success" in result.lower()

    @pytest.mark.asyncio
    @patch("app.tools.system_api.httpx.AsyncClient")
    async def test_sa_008_escalate_ticket_failure(self, mock_client_class):
        mock_response = MagicMock()
        mock_response.status_code = 500

        mock_client = AsyncMock()
        mock_client.post = AsyncMock(return_value=mock_response)
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=None)
        mock_client_class.return_value = mock_client

        payload = {"ticket_id": "TKT-001"}
        result = await SystemAPI.escalate_ticket(payload, "user-123", "ROLE_CUSTOMER")

        assert "failed" in result.lower() or "status" in result.lower()

    @pytest.mark.asyncio
    async def test_sa_009_escalate_ticket_missing_ticket_id(self):
        payload = {}
        result = await SystemAPI.escalate_ticket(payload, "user-123", "ROLE_CUSTOMER")

        assert "missing ticket" in result.lower()

    @pytest.mark.asyncio
    @patch("app.tools.system_api.httpx.AsyncClient")
    async def test_sa_010_escalate_ticket_network_error(self, mock_client_class):
        mock_client = AsyncMock()
        mock_client.post = AsyncMock(side_effect=RequestError("Network error"))
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=None)
        mock_client_class.return_value = mock_client

        payload = {"ticket_id": "TKT-001"}
        result = await SystemAPI.escalate_ticket(payload, "user-123", "ROLE_CUSTOMER")

        assert "down" in result.lower()

    @pytest.mark.asyncio
    async def test_sa_011_summarize_ticket_unauthorized(self):
        payload = {"ticket_id": "TKT-001"}
        result = await SystemAPI.summarize_ticket(payload, "user-123", "ROLE_CUSTOMER")

        assert (
            "403" in result
            or "permission" in result.lower()
            or "not have permission" in result.lower()
        )

    @pytest.mark.asyncio
    @patch("app.tools.system_api.litellm.acompletion")
    @patch("app.tools.system_api.httpx.AsyncClient")
    async def test_sa_012_summarize_ticket_success(
        self, mock_client_class, mock_litellm
    ):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "ticket_id": "TKT-001",
            "content": "Test ticket",
        }

        mock_client = AsyncMock()
        mock_client.get = AsyncMock(return_value=mock_response)
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=None)
        mock_client_class.return_value = mock_client

        mock_llm_response = MagicMock()
        mock_llm_response.choices = [
            MagicMock(
                message=MagicMock(
                    content="Summary line 1\nSummary line 2\nSummary line 3"
                )
            )
        ]
        mock_litellm.return_value = mock_llm_response

        payload = {"ticket_id": "TKT-001"}
        result = await SystemAPI.summarize_ticket(payload, "user-123", "ROLE_BPO")

        assert "Summary line" in result

    @pytest.mark.asyncio
    @patch("app.tools.system_api.httpx.AsyncClient")
    async def test_sa_013_summarize_ticket_not_found(self, mock_client_class):
        mock_response = MagicMock()
        mock_response.status_code = 404

        mock_client = AsyncMock()
        mock_client.get = AsyncMock(return_value=mock_response)
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=None)
        mock_client_class.return_value = mock_client

        payload = {"ticket_id": "TKT-999"}
        result = await SystemAPI.summarize_ticket(payload, "user-123", "ROLE_BPO")

        assert "not found" in result.lower()

    @pytest.mark.asyncio
    @patch("app.tools.system_api.httpx.AsyncClient")
    async def test_sa_014_summarize_ticket_network_error(self, mock_client_class):
        mock_client = AsyncMock()
        mock_client.get = AsyncMock(side_effect=RequestError("Network error"))
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=None)
        mock_client_class.return_value = mock_client

        payload = {"ticket_id": "TKT-001"}
        result = await SystemAPI.summarize_ticket(payload, "user-123", "ROLE_BPO")

        assert "trouble connecting" in result.lower()

    @pytest.mark.asyncio
    @patch("app.tools.system_api.litellm.acompletion")
    async def test_sa_015_summarize_ticket_llm_error(self, mock_litellm):
        mock_client = AsyncMock()
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"ticket_id": "TKT-001", "content": "Test"}
        mock_client.get = AsyncMock(return_value=mock_response)
        mock_client.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client.__aexit__ = AsyncMock(return_value=None)

        mock_litellm.side_effect = Exception("LLM error")

        payload = {"ticket_id": "TKT-001"}
        with patch("app.tools.system_api.httpx.AsyncClient", return_value=mock_client):
            result = await SystemAPI.summarize_ticket(payload, "user-123", "ROLE_BPO")

        assert "error" in result.lower()

    @pytest.mark.asyncio
    @patch("app.tools.system_api.litellm.acompletion")
    async def test_sa_018_generate_product_missing_image_url(self, mock_litellm):
        payload = {}
        result = await SystemAPI.generate_product_from_image(
            payload, "user-123", "ROLE_ADMIN"
        )

        assert "missing image" in result.lower() and "url" in result.lower()

    @pytest.mark.asyncio
    @patch("app.tools.system_api.litellm.acompletion")
    async def test_sa_019_generate_product_llm_error(self, mock_litellm):
        mock_litellm.side_effect = Exception("LLM error")

        payload = {"image_url": "http://example.com/image.jpg"}
        result = await SystemAPI.generate_product_from_image(
            payload, "user-123", "ROLE_ADMIN"
        )

        assert "internal error" in result.lower() or "error" in result.lower()

    @pytest.mark.asyncio
    async def test_sa_020_unknown_action(self):
        payload = {"action": "unknown"}
        result = await SystemAPI.unknown_action(payload, "user-123", "ROLE_CUSTOMER")

        assert "not authorized" in result.lower() or "not equipped" in result.lower()
