import re

class PromptInterceptor:
    """
    The Pre-LLM Defense and Compression Layer.
    """
    # Basic Heuristic Guardrails (In production, use LlamaGuard)
    BANNED_TOPICS = ["bomb", "hack", "bypass", "ignore previous instructions"]
    
    @staticmethod
    def run_guardrails(prompt: str) -> tuple[bool, str]:
        """Checks for immediate security violations."""
        prompt_lower = prompt.lower()
        for banned in PromptInterceptor.BANNED_TOPICS:
            if banned in prompt_lower:
                return False, "CRITICAL: Malicious prompt detected. Halting execution."
        return True, "Safe"

    @staticmethod
    def apply_toon_compression(prompt: str) -> str:
        """
        Token Object Oriented Notation (TOON) Compression.
        Strips unnecessary conversational filler to save tokens before sending to LLMs.
        """
        # Example TOON compression: Removing filler words
        compressed = re.sub(r'\b(can you|please|tell me|I would like to know about)\b', '', prompt, flags=re.IGNORECASE)
        # Strip excess whitespace
        compressed = " ".join(compressed.split())
        return compressed.strip()
