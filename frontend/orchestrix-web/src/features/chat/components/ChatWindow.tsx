import React, { useRef, useEffect, useState } from 'react';
import { Send, X, AlertCircle, Loader2 } from 'lucide-react';
import { ChatMessageItem } from './ChatMessageItem';
import { useChatStream } from '../hooks/useChatStream';

export const ChatWindow = ({ onClose }: { onClose: () => void }) => {
  const { messages, sendMessage, isStreaming, loadingMessage, errorHeader } = useChatStream();
  const [inputValue, setInputValue] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loadingMessage]);

  const handleSend = () => {
    if (inputValue.trim() && !isStreaming) {
      sendMessage(inputValue);
      setInputValue('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col w-[380px] h-[600px] max-h-[85vh] bg-background rounded-2xl shadow-2xl border border-border overflow-hidden font-sans">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-muted/50 border-b border-border shrink-0 select-none">
        <div>
          <h3 className="font-semibold text-foreground text-sm tracking-tight">Orchestrix AI Support</h3>
          <p className="text-xs text-muted-foreground">Powered by Operations Grid</p>
        </div>
        <button 
          onClick={onClose}
          className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors border border-transparent hover:border-border"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Error Banner */}
      {errorHeader && (
        <div className="flex items-center space-x-2 bg-destructive/10 px-4 py-2 text-xs text-destructive shrink-0 border-b border-destructive/20 font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorHeader}</span>
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 relative scroll-smooth bg-background">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground space-y-3 select-none">
            <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center animate-pulse border border-primary/20 shadow-sm">
              <span className="text-xl">✨</span>
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground tracking-tight">How can I help you today?</p>
              <p className="text-xs mt-1 max-w-[200px] leading-relaxed">Ask me about your orders, support tickets, or catalog items.</p>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <ChatMessageItem key={msg.id} message={msg} />
          ))
        )}

        {/* Processing Indicator */}
        {loadingMessage && !isStreaming && (
          <div className="flex items-center space-x-2 text-xs text-primary mt-4 ml-2 bg-primary/5 w-fit px-3 py-1.5 rounded-full border border-primary/20 backdrop-blur-sm shadow-sm transition-all duration-300 font-medium tracking-wide">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>{loadingMessage}</span>
          </div>
        )}

        <div ref={bottomRef} className="h-1 p-1 shrink-0" />
      </div>

      {/* Input Area */}
      <div className="p-3 bg-card border-t border-border shrink-0">
        <div className="relative flex items-center bg-muted rounded-xl px-2 py-1.5 transition-all focus-within:ring-2 focus-within:ring-primary/50 focus-within:bg-background border border-transparent focus-within:border-primary/20 shadow-inner">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isStreaming}
            placeholder={isStreaming ? "AI is processing..." : "Message Orchestrix Assistant..."}
            className="flex-1 bg-transparent border-none outline-none text-sm text-foreground placeholder:text-muted-foreground disabled:opacity-50 px-2 py-1"
            autoFocus
          />
          <button
            onClick={handleSend}
            disabled={!inputValue.trim() || isStreaming}
            className="ml-1 p-2 rounded-lg bg-primary text-primary-foreground disabled:bg-muted disabled:text-muted-foreground hover:bg-primary/90 transition-all shadow-sm active:scale-95 disabled:active:scale-100 disabled:shadow-none"
          >
            <Send className="w-4 h-4 ml-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
