import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { User, Bot } from 'lucide-react';
import { ChatMessage } from '../types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const ChatMessageItem = ({ message }: { message: ChatMessage }) => {
  const isUser = message.role === 'user';

  return (
    <div
      className={cn(
        "flex w-full mt-4 space-x-3 max-w-full",
        isUser ? "justify-end" : "justify-start"
      )}
    >
      {!isUser && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-secondary/10 flex items-center justify-center border border-secondary/20">
          <Bot className="w-5 h-5 text-secondary" />
        </div>
      )}
      <div
        className={cn(
          "relative text-sm rounded-2xl px-4 py-3 max-w-[85%] break-words shadow-sm border",
          isUser
            ? "bg-primary text-primary-foreground rounded-br-none border-primary/20"
            : "bg-card text-card-foreground rounded-bl-none border-border"
        )}
      >
        <div className="text-sm prose-p:leading-relaxed">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              p({ children }) {
                return <p className="mb-2 last:mb-0 leading-relaxed text-current">{children}</p>;
              },
              ul({ children }) {
                return <ul className="list-disc ml-5 mb-2 opacity-90">{children}</ul>;
              },
              ol({ children }) {
                return <ol className="list-decimal ml-5 mb-2 opacity-90">{children}</ol>;
              },
              li({ children }) {
                return <li className="mb-1">{children}</li>;
              },
              strong({ children }) {
                return <strong className="font-semibold text-current">{children}</strong>;
              },
              code({ node, className, children, ...props }: any) {
                const inline = !String(children).includes('\n');
                return inline ? (
                  <code className="bg-foreground/10 rounded px-1.5 py-0.5 font-mono text-[11px]" {...props}>
                    {children}
                  </code>
                ) : (
                  <div className="overflow-x-auto bg-muted text-muted-foreground rounded-md p-3 my-2 text-xs font-mono shadow-inner border border-border">
                    <code {...props}>{children}</code>
                  </div>
                );
              }
            }}
          >
            {message.content}
          </ReactMarkdown>
        </div>
        {message.agentName && !isUser && (
          <div className="text-[10px] text-muted-foreground mt-2 font-medium tracking-wide border-t border-border pt-2 uppercase">
            Agent · {message.agentName}
          </div>
        )}
      </div>
      {isUser && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-muted flex items-center justify-center border border-border">
          <User className="w-4 h-4 text-muted-foreground" />
        </div>
      )}
    </div>
  );
};
