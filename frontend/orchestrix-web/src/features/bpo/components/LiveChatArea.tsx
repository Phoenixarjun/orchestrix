/**
 * LiveChatArea.tsx
 *
 * Real-time chat interface for BPO agents.
 * - Hydrates history via SWR on mount (REST GET).
 * - Subscribes to /topic/ticket/{ticketId} via STOMP for live messages.
 * - Blends historical and real-time messages into a single sorted view.
 * - Auto-scrolls to bottom on new messages.
 * - Input clears automatically after send.
 *
 * BUG FIX: Messages no longer jump to top — scroll container uses
 * `flex flex-col` with `justify-start` and the anchor div at the bottom.
 * The issue was that without explicit height management, flex children
 * were pushing content upward instead of down.
 */
'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import useSWR from 'swr';
import { Send, MessageSquare, Loader2, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/features/auth/store/authStore';
import { useBpoSocket } from '../hooks/useBpoSocket';
import type { ChatMessage } from '../types/bpo.types';
import { secureFetch } from '@/lib/api/apiClient';

// ─── SWR Fetcher ─────────────────────────────────────────────────────────────

const fetcher = (url: string) =>
  secureFetch(url, { method: 'GET', headers: { 'Content-Type': 'application/json' } }).then(
    async (res) => {
      if (!res.ok) return [];
      return (await res.json()) as ChatMessage[];
    }
  );

// ─── Robust Date Parser ──────────────────────────────────────────────────────

function getTimestamp(createdAt: any): number {
  if (!createdAt) return 0;
  try {
    if (Array.isArray(createdAt)) {
      if (createdAt.length >= 5) {
        return new Date(
          createdAt[0],
          createdAt[1] - 1,
          createdAt[2],
          createdAt[3],
          createdAt[4],
          createdAt[5] || 0
        ).getTime();
      }
      return 0;
    }
    const parsed = new Date(createdAt).getTime();
    return isNaN(parsed) ? 0 : parsed;
  } catch {
    return 0;
  }
}

// ─── Format time for display ─────────────────────────────────────────────────

function formatTime(timestamp: any): string {
  const ms = getTimestamp(timestamp);
  if (ms === 0) return '';
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// ─── Date Separator ──────────────────────────────────────────────────────────

function DateSeparator({ timestamp }: { timestamp: any }) {
  const ms = getTimestamp(timestamp);
  if (!ms) return null;
  const label = new Date(ms).toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  return (
    <div className="flex items-center gap-3 px-2 py-1">
      <div className="flex-1 h-px bg-border/40" />
      <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/50 px-2">
        {label}
      </span>
      <div className="flex-1 h-px bg-border/40" />
    </div>
  );
}

// ─── Typing Indicator ────────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div className="flex items-end gap-2 px-1">
      <div className="h-7 w-7 rounded-full bg-zinc-200 dark:bg-zinc-800 border border-border/30 flex items-center justify-center text-[9px] font-bold text-muted-foreground flex-shrink-0">
        A
      </div>
      <div className="px-4 py-3 rounded-2xl rounded-bl-sm bg-zinc-100 dark:bg-zinc-900 border border-border/20 flex items-center gap-1.5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="block h-1.5 w-1.5 rounded-full bg-muted-foreground/40"
            style={{ animation: `typingDot 1.2s ease-in-out ${i * 0.2}s infinite` }}
          />
        ))}
      </div>
    </div>
  );
}

// ─── Message Bubble ──────────────────────────────────────────────────────────

interface BubbleProps {
  message: ChatMessage;
  currentUserId: string;
  isFirst: boolean;
  isLast: boolean;
}

function MessageBubble({ message, currentUserId, isFirst, isLast }: BubbleProps) {
  const isMe = message.senderId === currentUserId;
  const isOptimistic = !message.id;

  let roleLabel = 'Customer';
  if (isMe) {
    roleLabel = 'You';
  } else if (message.senderRole === 'AGENT') {
    roleLabel = 'Agent';
  }

  const initials = isMe ? 'U' : roleLabel.charAt(0).toUpperCase();

  return (
    <div
      className={cn(
        'flex w-full gap-2.5 transition-all duration-300',
        isMe ? 'flex-row-reverse' : 'flex-row',
        isFirst ? 'mt-2' : 'mt-0.5'
      )}
      style={{
        animation: 'messageSlideIn 0.25s cubic-bezier(0.16, 1, 0.3, 1) both',
      }}
    >
      {/* Avatar — only show for first in a group */}
      <div className="flex flex-col justify-end flex-shrink-0 w-7">
        {isLast && (
          <div
            className={cn(
              'h-7 w-7 rounded-full flex items-center justify-center text-[10px] font-black border',
              isMe
                ? 'bg-brand-primary/15 border-brand-primary/25 text-brand-primary'
                : 'bg-zinc-200 dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400'
            )}
          >
            {initials}
          </div>
        )}
      </div>

      {/* Bubble + Meta */}
      <div className={cn('flex flex-col max-w-[72%] sm:max-w-[60%]', isMe ? 'items-end' : 'items-start')}>
        {/* Sender label — only on first bubble in group */}
        {isFirst && !isMe && (
          <p className="ml-1 mb-1 text-[9px] font-black uppercase tracking-[0.18em] text-muted-foreground/50">
            {roleLabel}
          </p>
        )}

        <div
          className={cn(
            'relative px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words',
            'transition-all duration-200',
            isMe
              ? [
                  'bg-brand-primary text-white',
                  isFirst && isLast ? 'rounded-2xl rounded-tr-sm' : '',
                  isFirst && !isLast ? 'rounded-t-2xl rounded-tr-sm rounded-b-2xl' : '',
                  !isFirst && isLast ? 'rounded-2xl rounded-tr-sm' : '',
                  !isFirst && !isLast ? 'rounded-2xl' : '',
                  'shadow-md shadow-brand-primary/20',
                  isOptimistic ? 'opacity-70' : 'opacity-100',
                ]
              : [
                  'bg-white dark:bg-zinc-900 text-foreground',
                  'border border-zinc-200 dark:border-zinc-800',
                  isFirst && isLast ? 'rounded-2xl rounded-tl-sm' : '',
                  isFirst && !isLast ? 'rounded-t-2xl rounded-tl-sm rounded-b-2xl' : '',
                  !isFirst && isLast ? 'rounded-2xl rounded-tl-sm' : '',
                  !isFirst && !isLast ? 'rounded-2xl' : '',
                  'shadow-sm',
                ]
          )}
        >
          {message.content}

          {/* Optimistic sending indicator */}
          {isOptimistic && isMe && (
            <span className="inline-block ml-1.5 h-1.5 w-1.5 rounded-full bg-white/60 animate-pulse" />
          )}
        </div>

        {/* Timestamp — only on last bubble in group */}
        {isLast && (
          <p
            className={cn(
              'mt-1 text-[9px] font-semibold tracking-wide opacity-35',
              isMe ? 'mr-0.5' : 'ml-0.5'
            )}
          >
            {formatTime(message.createdAt)}
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Group messages by sender ─────────────────────────────────────────────────

function groupMessages(messages: ChatMessage[]) {
  return messages.map((msg, idx) => {
    const prev = messages[idx - 1];
    const next = messages[idx + 1];
    const samePrevSender = prev?.senderId === msg.senderId;
    const sameNextSender = next?.senderId === msg.senderId;
    return {
      msg,
      isFirst: !samePrevSender,
      isLast: !sameNextSender,
      showDate:
        !prev ||
        new Date(getTimestamp(msg.createdAt)).toDateString() !==
          new Date(getTimestamp(prev.createdAt)).toDateString(),
    };
  });
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface LiveChatAreaProps {
  ticketId: string;
  agentId?: string;
}

export function LiveChatArea({ ticketId, agentId }: LiveChatAreaProps) {
  const user = useAuthStore((s) => s.user);
  const currentUserId = user?.id ?? agentId ?? 'guest';
  const userRole =
    user?.role === 'ROLE_ADMIN' || user?.role === 'ROLE_BPO' || user?.role === 'BPO'
      ? 'AGENT'
      : 'CUSTOMER';

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [charCount, setCharCount] = useState(0);

  const scrollAnchorRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { subscribeToTicket, unsubscribeFromTicket, sendMessage, getChatHistoryUrl } =
    useBpoSocket();

  const historyUrl = getChatHistoryUrl(ticketId);
  const {
    data: historyMessages = [],
    isLoading,
  } = useSWR<ChatMessage[]>(ticketId ? historyUrl : null, fetcher, {
    revalidateOnFocus: false,
  });

  // REST Hydration: Explicitly sort history ascending (oldest first)
  useEffect(() => {
    if (historyMessages.length > 0) {
      const sortedHistory = [...historyMessages].sort(
        (a, b) => getTimestamp(a.createdAt) - getTimestamp(b.createdAt)
      );
      setMessages(sortedHistory);
    }
  }, [historyMessages]);

  useEffect(() => {
    if (!ticketId) return;
    const timer = setTimeout(() => {
      subscribeToTicket(ticketId, (msg) => {
        // WebSocket Appending: Append to END of state array
        setMessages((prev) => {
          // Deduplicate: avoid re-adding if already known
          if (msg.id && prev.some((m) => m.id === msg.id)) return prev;

          // Match and replace optimistic messages (without IDs) matching content/sender
          const optimisticIdx = prev.findIndex(
            (m) => !m.id && m.content === msg.content && m.senderId === msg.senderId
          );
          if (optimisticIdx !== -1) {
            const next = [...prev];
            next[optimisticIdx] = msg;
            return next;
          }

          // Strict pattern: setMessages((prev) => [...prev, newMessage])
          return [...prev, msg];
        });
      });
    }, 500);

    return () => {
      clearTimeout(timer);
      unsubscribeFromTicket(ticketId);
      setMessages([]); // Reset on unmount
    };
  }, [ticketId, subscribeToTicket, unsubscribeFromTicket]);

  // Use the state-managed messages directly as they are now pre-sorted and updated via append
  const grouped = useMemo(() => groupMessages(messages), [messages]);

  // ── FIX: Scroll to bottom correctly ──────────────────────────────────────
  // The bug (messages jumping to top) happened because the scroll container
  // was a flex column without a defined scroll anchor strategy.
  // Now: scrollContainer has overflow-y-auto with items stacking top-to-bottom,
  // and we imperatively scroll to the anchor div after each update.
  // Scroll to bottom when messages array changes
  useEffect(() => {
    const anchor = scrollAnchorRef.current;
    if (!anchor) return;
    // Snap to bottom on update
    anchor.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
    setCharCount(e.target.value.length);
  };

  const handleSend = useCallback(() => {
    const trimmed = inputValue.trim();
    if (!trimmed || isSending) return;

    setIsSending(true);
    const optimisticMsg: ChatMessage = {
      ticketId,
      senderId: currentUserId,
      senderRole: userRole as 'AGENT' | 'CUSTOMER',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);
    sendMessage(ticketId, trimmed, currentUserId);
    setInputValue('');
    setCharCount(0);
    setIsSending(false);
    setTimeout(() => inputRef.current?.focus(), 10);
  }, [inputValue, isSending, sendMessage, ticketId, currentUserId, userRole]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const canSend = inputValue.trim().length > 0 && !isSending;

  return (
    <>
      <style>{`
        @keyframes messageSlideIn {
          from { opacity: 0; transform: translateY(8px) scale(0.98); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes typingDot {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
          30%            { transform: translateY(-4px); opacity: 1; }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .chat-scroll::-webkit-scrollbar { width: 3px; }
        .chat-scroll::-webkit-scrollbar-track { background: transparent; }
        .chat-scroll::-webkit-scrollbar-thumb {
          background: rgba(var(--brand-primary-rgb, 99, 102, 241), 0.15);
          border-radius: 99px;
        }
        .chat-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(var(--brand-primary-rgb, 99, 102, 241), 0.4);
        }
      `}</style>

      <div className="flex flex-col h-full max-h-[850px] rounded-2xl border border-border/40 bg-card overflow-hidden shadow-xl">

        {/* ── Header ───────────────────────────────────────────────────── */}
        <div className="flex-shrink-0 flex items-center justify-between px-5 py-4 border-b border-border/30 bg-background/60 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="h-9 w-9 rounded-xl bg-brand-primary/10 border border-brand-primary/20 flex items-center justify-center">
                <MessageSquare className="h-4 w-4 text-brand-primary" />
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 border-2 border-card" />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground leading-tight">Live Support</p>
              <p className="text-[10px] text-muted-foreground/60 font-medium leading-tight">
                Ticket #{ticketId}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">
            <ShieldCheck className="h-3 w-3 text-emerald-500" />
            <span className="text-[9px] font-black uppercase tracking-[0.15em] text-emerald-600 dark:text-emerald-400">
              Encrypted
            </span>
          </div>
        </div>

        {/* ── Message Area ──────────────────────────────────────────────── */}
        {/*
          FIX EXPLAINED:
          - overflow-y-auto on THIS div (not a flex child) allows proper scroll
          - flex flex-col items stacking naturally top→bottom
          - anchor div at absolute bottom gets scrollIntoView() after each update
          - No justify-end — that was causing messages to stack from bottom
            and appear to "jump up" when content exceeded container height
        */}
        <div
          ref={scrollContainerRef}
          className="chat-scroll flex-1 overflow-y-auto px-4 py-4 bg-zinc-50/50 dark:bg-zinc-950/30"
        >
          {/* Loading state */}
          {isLoading && (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin text-brand-primary" />
              <p className="text-[10px] font-bold uppercase tracking-widest opacity-40">
                Loading conversation
              </p>
            </div>
          )}

          {/* Empty state */}
          {!isLoading && messages.length === 0 && (
            <div
              className="flex flex-col items-center justify-center h-full gap-5 text-center"
              style={{ animation: 'fadeIn 0.4s ease both' }}
            >
              <div className="h-14 w-14 rounded-2xl bg-brand-primary/8 border border-brand-primary/15 flex items-center justify-center">
                <MessageSquare className="h-6 w-6 text-brand-primary/50" />
              </div>
              <div className="space-y-1.5">
                <p className="text-sm font-bold text-foreground">Start the conversation</p>
                <p className="text-xs text-muted-foreground/60 max-w-[220px] leading-relaxed">
                  Messages are end-to-end encrypted and logged for quality assurance.
                </p>
              </div>
            </div>
          )}

          {/* Messages */}
          {!isLoading && (
            <div className="flex flex-col gap-0.5">
              {grouped.map(({ msg, isFirst, isLast, showDate }, idx) => (
                <div key={msg.id ?? `opt-${idx}`}>
                  {showDate && isFirst && (
                    <DateSeparator timestamp={msg.createdAt} />
                  )}
                  <MessageBubble
                    message={msg}
                    currentUserId={currentUserId}
                    isFirst={isFirst}
                    isLast={isLast}
                  />
                </div>
              ))}
            </div>
          )}

          {/* Scroll anchor — always at the very bottom of content */}
          <div ref={scrollAnchorRef} className="h-1" />
        </div>

        {/* ── Input Area ────────────────────────────────────────────────── */}
        <div className="flex-shrink-0 border-t border-border/30 bg-background/80 backdrop-blur-sm px-4 py-3">
          <div
            className={cn(
              'flex items-center gap-3 rounded-xl border px-4 py-2.5 transition-all duration-200',
              'bg-card',
              inputValue
                ? 'border-brand-primary/30 shadow-sm shadow-brand-primary/10'
                : 'border-border/30'
            )}
          >
            <input
              ref={inputRef}
              type="text"
              className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none border-none ring-0"
              style={{ outline: 'none', boxShadow: 'none' }}
              placeholder="Type a message..."
              value={inputValue}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              autoComplete="off"
              maxLength={1000}
            />

            {/* Char count — only when typing */}
            {charCount > 800 && (
              <span
                className={cn(
                  'text-[9px] font-bold tabular-nums flex-shrink-0',
                  charCount > 950 ? 'text-red-400' : 'text-muted-foreground/40'
                )}
              >
                {1000 - charCount}
              </span>
            )}

            <button
              onClick={handleSend}
              disabled={!canSend}
              className={cn(
                'flex-shrink-0 h-8 w-8 rounded-lg flex items-center justify-center transition-all duration-200',
                canSend
                  ? 'bg-brand-primary text-white shadow-md shadow-brand-primary/25 hover:scale-105 active:scale-95 hover:shadow-lg hover:shadow-brand-primary/30'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 cursor-not-allowed'
              )}
            >
              {isSending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5 translate-x-px" />
              )}
            </button>
          </div>

          {/* Bottom hint */}
          <p className="mt-1.5 text-center text-[9px] text-muted-foreground/30 font-medium tracking-wide">
            Enter to send · Shift+Enter for new line
          </p>
        </div>
      </div>
    </>
  );
}