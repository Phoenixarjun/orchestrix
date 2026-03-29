export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  agentName?: string;
}

export interface SSEChunkPayload {
  status: 'processing' | 'streaming' | 'completed' | 'error';
  chunk?: string;
  message?: string;
  response?: string;
  agent?: string;
}
