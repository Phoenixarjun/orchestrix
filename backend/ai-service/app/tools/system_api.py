import httpx
import logging
import json
import litellm
from urllib.parse import urlparse
from typing import Dict, Any, Optional
from app.core.config import settings

logger = logging.getLogger(__name__)


class SystemAPI:

    @staticmethod
    def _get_secure_headers(
        user_id: str,
        role: str,
        auth_token: Optional[str] = None,
    ) -> Dict[str, str]:
        headers = {
            "X-User-Id": user_id,
            "X-User-Role": role,
            "Content-Type": "application/json",
        }
        if auth_token:
            headers["Authorization"] = (
                auth_token if auth_token.startswith("Bearer ") else f"Bearer {auth_token}"
            )
        return headers

    @staticmethod
    def _is_safe_public_image_url(image_url: str) -> bool:
        parsed = urlparse(image_url)
        if parsed.scheme not in ("http", "https") or not parsed.hostname:
            return False
        host = parsed.hostname.lower()
        blocked_hosts = {"localhost", "127.0.0.1", "0.0.0.0", "169.254.169.254"}
        if host in blocked_hosts or host.startswith("127.") or host.startswith("169.254."):
            return False
        return True

    @staticmethod
    async def get_order_status(
        payload: Dict[str, Any],
        user_id: str,
        role: str,
        auth_token: Optional[str] = None,
    ) -> str:
        order_id = payload.get("order_id")
        if not order_id:
            return "Error: I need an order ID to check the status."

        headers = SystemAPI._get_secure_headers(user_id, role, auth_token)
        url = f"{settings.GATEWAY_URL}/api/orders/{order_id}"

        async with httpx.AsyncClient(timeout=5.0) as client:
            try:
                logger.info(f"Calling Gateway: GET {url} for User {user_id}")
                response = await client.get(url, headers=headers)

                if response.status_code == 200:
                    data = response.json()
                    status = data.get("status", "UNKNOWN")
                    amount = data.get("totalAmount", "N/A")
                    return f"The current status of order {order_id} is '{status}'. The total amount is ${amount}."

                elif response.status_code == 403:
                    logger.warning(f"Unauthorized access attempt by user {user_id} for order {order_id}")
                    return "Security Alert: You do not have permission to view this order."

                elif response.status_code == 404:
                    return f"I couldn't find an order with the ID {order_id}. Please check the number and try again."

                else:
                    logger.error(f"Gateway returned {response.status_code}: {response.text}")
                    return "The Order Service is currently experiencing issues. Please try again later."

            except httpx.RequestError as e:
                logger.error(f"Network error calling Gateway: {str(e)}")
                return "I'm having trouble connecting to our internal systems right now. Please try again."

    @staticmethod
    async def escalate_ticket(
        payload: Dict[str, Any],
        user_id: str,
        role: str,
        auth_token: Optional[str] = None,
    ) -> str:
        ticket_id = payload.get("ticket_id")
        reason = payload.get("reason", "Customer requested escalation via AI.")

        if not ticket_id:
            return "Error: Missing ticket ID."

        headers = SystemAPI._get_secure_headers(user_id, role, auth_token)
        url = f"{settings.GATEWAY_URL}/api/bpo/tickets/{ticket_id}/escalate"

        async with httpx.AsyncClient(timeout=5.0) as client:
            try:
                response = await client.post(url, headers=headers, json={"reason": reason})
                if response.status_code in [200, 201]:
                    return f"Success! Ticket {ticket_id} has been escalated to our Tier 2 BPO team."
                return f"Failed to escalate ticket. System returned status {response.status_code}."
            except Exception as e:
                logger.error(f"Escalation failed: {str(e)}")
                return "The Ticketing service is down. I cannot escalate right now."

    @staticmethod
    async def summarize_ticket(
        payload: Dict[str, Any],
        user_id: str,
        role: str,
        auth_token: Optional[str] = None,
    ) -> str:
        if role not in ["ROLE_BPO", "ROLE_ADMIN"]:
            logger.warning(f"Unauthorized summarize_ticket attempt by user {user_id} with role {role}")
            return "403 Security Alert: You do not have permission to view or summarize tickets."

        ticket_id = payload.get("ticket_id")
        if not ticket_id:
            return "Error: Missing ticket ID for summarization."

        headers = SystemAPI._get_secure_headers(user_id, role, auth_token)
        url = f"{settings.GATEWAY_URL}/api/bpo/tickets/{ticket_id}"

        async with httpx.AsyncClient(timeout=5.0) as client:
            try:
                logger.info(f"Calling Gateway: GET {url} for User {user_id}")
                response = await client.get(url, headers=headers)

                if response.status_code == 200:
                    ticket_data = response.json()
                    ticket_content = json.dumps(ticket_data, indent=2)
                elif response.status_code == 403:
                    return f"Security Alert: System denied access to ticket {ticket_id}."
                elif response.status_code == 404:
                    return f"Error: Ticket {ticket_id} not found."
                else:
                    logger.error(f"Gateway returned {response.status_code}: {response.text}")
                    return f"The Ticketing System returned status {response.status_code}. Cannot summarize right now."

            except httpx.RequestError as e:
                logger.error(f"Network error fetching ticket {ticket_id}: {str(e)}")
                return "I'm having trouble connecting to the Ticketing Service right now. Please try again."

        prompt = f"Summarize the following ticket thread into exactly 3 concise bullet points:\n\n{ticket_content}"

        try:
            response = await litellm.acompletion(
                model="groq/llama3-8b-8192",
                messages=[{"role": "user", "content": prompt}],
                api_key=settings.GROQ_API_KEY,
                temperature=0.0,
                timeout=15.0,
            )
            return response.choices[0].message.content.strip()

        except Exception as e:
            logger.error(f"LLM Error during summarization: {str(e)}")
            return "An internal error occurred while trying to summarize this ticket."

    @staticmethod
    async def generate_product_from_image(
        payload: Dict[str, Any],
        user_id: str,
        role: str,
    ) -> str:
        if role != "ROLE_ADMIN":
            logger.warning(f"Unauthorized generate_product_from_image attempt by user {user_id} with role {role}")
            return "403 Security Alert: You do not have permission to use the multimodal product vision tool."

        image_url = payload.get("image_url")
        if not image_url:
            return "Error: Missing image URL to generate product from."

        if not SystemAPI._is_safe_public_image_url(str(image_url)):
            return "Error: Invalid or restricted image URL."

        system_prompt = (
            "You are a strict product data extraction model. "
            "Return ONLY a raw JSON object string with these strictly formatted keys: "
            "name, brand, description (SEO optimized), category, and an estimated price. Do not use markdown blocks."
        )

        try:
            response = await litellm.acompletion(
                model="openrouter/openai/gpt-4o-mini",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": "Extract the product data from this image."},
                            {"type": "image_url", "image_url": {"url": image_url}},
                        ],
                    },
                ],
                api_key=settings.OPENROUTER_API_KEY,
                temperature=0.0,
                timeout=15.0,
            )
            return response.choices[0].message.content.strip()

        except Exception as e:
            logger.error(f"LLM Error during vision extraction: {str(e)}")
            return "An internal error occurred while analyzing the image."

    @staticmethod
    async def unknown_action(payload: Dict[str, Any], user_id: str, role: str) -> str:
        return "System Response: I am not authorized or equipped to perform that specific action."