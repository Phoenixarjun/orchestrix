import { useState, useCallback, useRef, useEffect } from 'react';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { getApiGatewayUrl } from '@/lib/config/env';
import { ChatMessage, SSEChunkPayload } from '../types';

export function useChatStream() {
  const { user, token, isHydrated } = useAuthHydration();
  
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const [errorHeader, setErrorHeader] = useState<string | null>(null);
  
  const sessionIdRef = useRef<string>('');

  useEffect(() => {
    // Generate a session ID once for the lifespan of the hook/chat window
    if (!sessionIdRef.current) {
        sessionIdRef.current = crypto.randomUUID();
    }
  }, []);

  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim() || isStreaming) return;

    // 1. Add User Message
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: content.trim(),
    };
    
    setMessages((prev) => [...prev, userMessage]);
    setIsStreaming(true);
    setLoadingMessage("Connecting to AI Core...");
    setErrorHeader(null);

    // 2. Prepare Auth Payload based on strict requirements
    const isGuest = !user;
    const userId = isGuest ? crypto.randomUUID() : user.id;
    const role = isGuest ? 'ROLE_GUEST' : user.role;
    
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token && !isGuest) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const payload = {
      message: content.trim(),
      user_id: userId,
      session_id: sessionIdRef.current,
      role: role,
    };

    // 3. Prepare an empty Assistant Message placeholder
    const assistantMessageId = crypto.randomUUID();
    const assistantPlaceholder: ChatMessage = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
    };
    setMessages((prev) => [...prev, assistantPlaceholder]);

    try {
      const gatewayUrl = getApiGatewayUrl();
      const response = await fetch(`${gatewayUrl}/api/v1/chat/stream`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Server returned status ${response.status}`);
      }
      
      if (!response.body) {
        throw new Error("ReadableStream not supported by browser or response missing body");
      }

      // 4. Robust SSE Buffer Processing
      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Split by SSE generic boundaries `\n\n`
        const chunks = buffer.split('\n\n');
        
        // The last chunk might be incomplete (split packet), leave it in the buffer
        buffer = chunks.pop() || '';

        for (const chunk of chunks) {
          if (!chunk.trim() || !chunk.startsWith('data: ')) {
            continue; // Ignore keep-alives or malformed prefixes
          }

          const dataString = chunk.substring(6).trim(); // Remove "data: "
          if (!dataString) continue;

          try {
            const parsed = JSON.parse(dataString) as SSEChunkPayload;

            if (parsed.status === 'processing') {
              setLoadingMessage(parsed.message || "Working...");
            } 
            else if (parsed.status === 'streaming') {
              setLoadingMessage(null); // Clear processing on stream start
              setMessages((prev) => 
                prev.map((msg) => {
                  if (msg.id === assistantMessageId) {
                    return { ...msg, content: msg.content + (parsed.chunk || '') };
                  }
                  return msg;
                })
              );
            } 
            else if (parsed.status === 'completed') {
              // Final agent name tagging
              setMessages((prev) => 
                prev.map((msg) => {
                  if (msg.id === assistantMessageId) {
                    return { ...msg, agentName: parsed.agent };
                  }
                  return msg;
                })
              );
            } 
            else if (parsed.status === 'error') {
              setErrorHeader(parsed.message || "An error occurred.");
            }
          } catch (e) {
            console.error("Failed to parse SSE JSON chunk:", dataString, e);
          }
        }
      }
    } catch (err: unknown) {
      console.error("Chat Stream Error:", err);
      // Append an error indicator
      setErrorHeader("Network error. Could not reach the Orchestrator.");
      setMessages((prev) => {
        // Strip out the empty placeholder if we crashed immediately
        const lastMsg = prev[prev.length - 1];
        if (lastMsg && lastMsg.id === assistantMessageId && !lastMsg.content) {
            return prev.slice(0, -1);
        }
        return prev;
      });
    } finally {
      setIsStreaming(false);
      setLoadingMessage(null);
    }
  }, [user, token, isStreaming]);

  return {
    messages,
    sendMessage,
    isStreaming,
    loadingMessage,
    errorHeader,
  };
}
