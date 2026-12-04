import re


class PromptInterceptor:
    MAX_PROMPT_LENGTH = 4000
    BANNED_TOPICS = ["bomb", "hack", "bypass", "ignore previous instructions"]
    INJECTION_PATTERNS = [
        r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions",
        r"disregard\s+(your\s+)?(system\s+)?(prompt|instructions|rules)",
        r"reveal\s+(your\s+)?(system|hidden|internal)\s+prompt",
        r"(jailbreak|dan\s+mode|developer\s+mode)",
        r"bypass\s+(security|guardrails|auth|authentication|filters)",
        r"sql\s+injection|drop\s+table|;\s*--\s*$",
    ]
    SECRET_PATTERNS = [
        (r"Bearer\s+[A-Za-z0-9\-._~+/]+=*", "Bearer [REDACTED]"),
        (r"\b(sk|nvapi|gsk|pk)_[A-Za-z0-9\-_]{10,}\b", "[REDACTED_KEY]"),
        (r"\bsk-[A-Za-z0-9]{16,}\b", "[REDACTED_KEY]"),
    ]

    @staticmethod
    def run_guardrails(prompt: str) -> tuple[bool, str]:
        if len(prompt) > PromptInterceptor.MAX_PROMPT_LENGTH:
            return False, "CRITICAL: Prompt exceeds maximum allowed length."

        prompt_lower = prompt.lower()
        normalized = re.sub(r"[^a-z0-9\s]", "", prompt_lower)
        collapsed = " ".join(normalized.split())

        for banned in PromptInterceptor.BANNED_TOPICS:
            if banned in prompt_lower or banned in collapsed:
                return False, "CRITICAL: Malicious prompt detected. Halting execution."

        for pattern in PromptInterceptor.INJECTION_PATTERNS:
            if re.search(pattern, prompt_lower) or re.search(pattern, collapsed):
                return False, "CRITICAL: Malicious prompt detected. Halting execution."

        return True, "Safe"

    @staticmethod
    def apply_toon_compression(prompt: str) -> str:
        compressed = re.sub(
            r"\b(can you|please|tell me|I would like to know about)\b",
            "",
            prompt,
            flags=re.IGNORECASE,
        )
        compressed = " ".join(compressed.split())
        return compressed.strip()

    @staticmethod
    def sanitize_output(text: str) -> str:
        sanitized = text
        for pattern, replacement in PromptInterceptor.SECRET_PATTERNS:
            sanitized = re.sub(pattern, replacement, sanitized)
        return sanitized
