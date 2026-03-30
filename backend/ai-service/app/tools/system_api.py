import httpx
import logging
import json
import litellm
from typing import Dict, Any
from app.core.config import settings

logger = logging.getLogger(__name__)

class SystemAPI:
    """
    Secure HTTP Client for communicating with the Orchestrix Microservice cluster via the API Gateway.
    """
    
    @staticmethod
    def _get_secure_headers(user_id: str, role: str) -> Dict[str, str]:
        """Injects identity headers for microservice authorization."""
        return {
            "X-User-Id": user_id,
            "X-User-Role": role,
            "Content-Type": "application/json"
        }

    @staticmethod
    async def get_order_status(payload: Dict[str, Any], user_id: str, role: str) -> str:
        """
        Hits the Order Service via the Gateway to fetch live status.
        """
        order_id = payload.get("order_id")
        if not order_id:
            return "Error: I need an order ID to check the status."
            
        headers = SystemAPI._get_secure_headers(user_id, role)
        url = f"{settings.GATEWAY_URL}/api/orders/{order_id}"
        
        # 5-second timeout to prevent the AI from hanging if the Java service is down
        async with httpx.AsyncClient(timeout=5.0) as client:
            try:
                logger.info(f"Calling Gateway: GET {url} for User {user_id}")
                response = await client.get(url, headers=headers)
                
                # Handle standard HTTP responses securely
                if response.status_code == 200:
                    data = response.json()
                    status = data.get("status", "UNKNOWN")
                    # Using camelCase totalAmount as is standard in Java Spring Boot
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
    async def escalate_ticket(payload: Dict[str, Any], user_id: str, role: str) -> str:
        """
        Example POST request to a BPO/Ticketing service.
        """
        ticket_id = payload.get("ticket_id")
        reason = payload.get("reason", "Customer requested escalation via AI.")
        
        if not ticket_id:
            return "Error: Missing ticket ID."
            
        headers = SystemAPI._get_secure_headers(user_id, role)
        url = f"{settings.GATEWAY_URL}/api/tickets/{ticket_id}/escalate"
        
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
    async def summarize_ticket(payload: Dict[str, Any], user_id: str, role: str) -> str:
        """
        Phase 1 Feature: Summarizes a BPO ticket into 3 lightweight bullet points using Groq.
        """
        if role not in ["ROLE_BPO", "ROLE_ADMIN"]:
            logger.warning(f"Unauthorized summarize_ticket attempt by user {user_id} with role {role}")
            return "403 Security Alert: You do not have permission to view or summarize tickets."
            
        ticket_id = payload.get("ticket_id")
        if not ticket_id:
            return "Error: Missing ticket ID for summarization."
            
        headers = SystemAPI._get_secure_headers(user_id, role)
        url = f"{settings.GATEWAY_URL}/api/tickets/{ticket_id}"
        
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

        # Perform the LLM call if network fetched successfully
        prompt = f"Summarize the following ticket thread into exactly 3 concise bullet points:\n\n{ticket_content}"
        
        try:
            response = await litellm.acompletion(
                model="groq/llama3-8b-8192",
                messages=[{"role": "user", "content": prompt}],
                api_key=settings.GROQ_API_KEY,
                temperature=0.0
            )
            return response.choices[0].message.content.strip()
            
        except Exception as e:
            logger.error(f"LLM Error during summarization: {str(e)}")
            return "An internal error occurred while trying to summarize this ticket."

    @staticmethod
    async def generate_product_from_image(payload: Dict[str, Any], user_id: str, role: str) -> str:
        """
        Phase 2 Feature: Admin Multimodal Vision tool to extract JSON product representation.
        """
        if role != "ROLE_ADMIN":
            logger.warning(f"Unauthorized generate_product_from_image attempt by user {user_id} with role {role}")
            return "403 Security Alert: You do not have permission to use the multimodal product vision tool."
            
        image_url = payload.get("image_url")
        if not image_url:
            return "Error: Missing image URL to generate product from."
            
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
                            {"type": "image_url", "image_url": {"url": image_url}}
                        ]
                    }
                ],
                api_key=settings.OPENROUTER_API_KEY,
                temperature=0.0
            )
            return response.choices[0].message.content.strip()
            
        except Exception as e:
            logger.error(f"LLM Error during vision extraction: {str(e)}")
            return "An internal error occurred while analyzing the image."

    @staticmethod
    async def unknown_action(payload: Dict[str, Any], user_id: str, role: str) -> str:
        return "System Response: I am not authorized or equipped to perform that specific action."