import httpx
import logging

logger = logging.getLogger(__name__)

class SystemAPI:
    """
    Secure HTTP Client for communicating with the Orchestrix Microservice cluster.
    """
    # Assuming your API Gateway is running on localhost:8080 in dev
    GATEWAY_URL = "http://localhost:8080"
    
    @staticmethod
    def _get_secure_headers(user_id: str, role: str) -> dict:
        """Injects identity headers for microservice authorization."""
        return {
            "X-User-Id": user_id,
            "X-User-Role": role,
            "Content-Type": "application/json"
        }

    @staticmethod
    async def get_order_status(payload: dict, user_id: str, role: str) -> str:
        order_id = payload.get("order_id")
        if not order_id:
            return "Error: Missing order_id."
            
        headers = SystemAPI._get_secure_headers(user_id, role)
        
        async with httpx.AsyncClient() as client:
            try:
                # Make the actual call to the Java Order Service (via Gateway)
                # response = await client.get(f"{SystemAPI.GATEWAY_URL}/api/orders/{order_id}", headers=headers)
                
                # Mocking the actual network call for now until we test end-to-end
                logger.info(f"Mocking HTTP GET to /api/orders/{order_id} with headers {headers}")
                
                # If the Java service returned 403 Forbidden because User A tried to read User B's order:
                # if response.status_code == 403:
                #     return "System Response: You do not have permission to view this order."
                
                return f"System Response: Securely fetched Order {order_id}. Status is IN_TRANSIT."
            except Exception as e:
                logger.error(f"Failed to call Order Service: {str(e)}")
                return "System Response: The Order Service is currently unavailable."

    @staticmethod
    async def escalate_ticket(payload: dict, user_id: str, role: str) -> str:
        ticket_id = payload.get("ticket_id", "UNKNOWN")
        headers = SystemAPI._get_secure_headers(user_id, role)
        
        async with httpx.AsyncClient() as client:
            try:
                logger.info(f"Mocking HTTP POST to escalate ticket {ticket_id} with headers {headers}")
                # response = await client.post(f"{SystemAPI.GATEWAY_URL}/api/tickets/{ticket_id}/escalate", headers=headers)
                return f"System Response: Ticket {ticket_id} has been escalated to Tier 2 Support."
            except Exception as e:
                logger.error(f"Failed to escalate ticket: {str(e)}")
                return "System Response: The BPO Service is currently unavailable."

    @staticmethod
    async def unknown_action(payload: dict) -> str:
        return "System Response: I do not have a tool to perform that specific action yet."
