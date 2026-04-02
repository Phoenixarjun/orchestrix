'use client';

import React, { createContext, useContext, useEffect, useRef, useCallback, useState } from 'react';
import { Client, type IMessage, type StompSubscription } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { toast } from 'sonner';
import { mutate } from 'swr';
import { useAuthStore } from '@/features/auth/store/authStore';
import type { ChatMessage } from '../types/bpo.types';

const WS_ENDPOINT = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:9007/ws-support';
const BPO_API_BASE = process.env.NEXT_PUBLIC_BPO_API_URL || 'http://localhost:9007/api/bpo';

interface BpoSocketContextValue {
  subscribeToTicket: (ticketId: string, onMessage: (msg: ChatMessage) => void) => void;
  unsubscribeFromTicket: (ticketId: string) => void;
  sendMessage: (ticketId: string, content: string, senderId: string, customRole?: string) => void;
  getChatHistoryUrl: (ticketId: string) => string;
  isConnected: boolean;
}

const BpoSocketContext = createContext<BpoSocketContextValue | null>(null);

export function BpoSocketProvider({ children }: { children: React.ReactNode }) {
  const clientRef = useRef<Client | null>(null);
  const subscriptionsRef = useRef<Map<string, StompSubscription>>(new Map());
  const [isConnected, setIsConnected] = useState(false);

  const user = useAuthStore((s) => s.user);
  const userId = user?.id;
  const userRole = user?.role;

  useEffect(() => {
    if (!userId) return;

    const client = new Client({
      webSocketFactory: () => new SockJS(WS_ENDPOINT),
      connectHeaders: {
        login: userId,
      },
      reconnectDelay: 5000,
      onConnect: () => {
        setIsConnected(true);
        console.info('[BPO_SOCKET] Connected.');

        // Role-Aware Queue Subscription: Only Agents/Admins need auto-assignments
        const isAgent = userRole === 'ROLE_BPO' || userRole === 'ROLE_ADMIN' || userRole === 'BPO' || userRole === 'ADMIN';

        if (isAgent) {
          console.info('[BPO_SOCKET] Agent detected. Subscribing to personal assignment queue...');
          const agentQueueSub = client.subscribe(
            `/queue/agent/${userId}/tickets`,
            (message: IMessage) => {
              try {
                const ticket = JSON.parse(message.body);
                const ticketId = ticket.id ?? ticket.ticketId;
                const category = ticket.category ?? 'Support';

                toast.success('New ticket auto-assigned!', {
                  description: `Ticket ${String(ticketId).substring(0, 8).toUpperCase()} (${String(category).replace('_', ' ')}) has been routed to you.`,
                  duration: 8000,
                  action: {
                    label: 'View',
                    onClick: () => {
                      window.location.href = `/bpo-dashboard/tickets/${ticketId}`;
                    },
                  },
                });

                mutate((key: unknown) => typeof key === 'string' && key.includes('/tickets'));
              } catch (err) {
                console.error('[BPO_SOCKET] Failed to parse assignment notification:', err);
              }
            }
          );
          subscriptionsRef.current.set(`agent-queue-${userId}`, agentQueueSub);
        }
      },
      onStompError: (frame) => {
        console.error('[BPO_SOCKET] STOMP error:', frame.headers?.message);
      },
      onDisconnect: () => {
        setIsConnected(false);
        console.info('[BPO_SOCKET] Disconnected.');
      },
    });

    client.activate();
    clientRef.current = client;

    return () => {
      subscriptionsRef.current.forEach((sub) => {
        try { sub.unsubscribe(); } catch { /* ignore */ }
      });
      subscriptionsRef.current.clear();
      client.deactivate();
    };
  }, [userId, userRole]);

  const subscribeToTicket = useCallback((ticketId: string, onMessage: (msg: ChatMessage) => void) => {
    const client = clientRef.current;
    if (!client?.connected) {
      console.warn('[BPO_SOCKET] Cannot subscribe — client not connected yet.');
      return;
    }

    const topic = `/topic/ticket/${ticketId}`;
    if (subscriptionsRef.current.has(topic)) return;

    const sub = client.subscribe(topic, (message: IMessage) => {
      try {
        const chatMessage = JSON.parse(message.body) as ChatMessage;
        onMessage(chatMessage);
      } catch (err) {
        console.error('[BPO_SOCKET] Failed to parse chat message:', err);
      }
    });

    subscriptionsRef.current.set(topic, sub);
  }, []);

  const unsubscribeFromTicket = useCallback((ticketId: string) => {
    const topic = `/topic/ticket/${ticketId}`;
    const existing = subscriptionsRef.current.get(topic);
    if (existing) {
      try { existing.unsubscribe(); } catch { /* ignore */ }
      subscriptionsRef.current.delete(topic);
    }
  }, []);

  const sendMessage = useCallback((ticketId: string, content: string, senderId: string, customRole?: string) => {
    const client = clientRef.current;
    if (!client?.connected) {
      console.warn('[BPO_SOCKET] Cannot send — client not connected.');
      return;
    }
    
    const roleArg = customRole 
      ? customRole 
      : (userRole === 'ROLE_BPO' || userRole === 'ROLE_ADMIN' || userRole === 'BPO' || userRole === 'ADMIN')
        ? 'AGENT'
        : 'CUSTOMER';

    client.publish({
      destination: '/app/chat.sendMessage',
      body: JSON.stringify({
        ticketId,
        senderId,
        senderRole: roleArg,
        content,
      }),
    });
  }, [userRole]);

  const getChatHistoryUrl = useCallback((ticketId: string) => `${BPO_API_BASE}/tickets/${ticketId}/messages`, []);

  const value = {
    subscribeToTicket,
    unsubscribeFromTicket,
    sendMessage,
    getChatHistoryUrl,
    isConnected,
  };

  return <BpoSocketContext.Provider value={value}>{children}</BpoSocketContext.Provider>;
}

export function useBpoSocketContext() {
  const context = useContext(BpoSocketContext);
  if (!context) {
    throw new Error('useBpoSocketContext must be used within a BpoSocketProvider');
  }
  return context;
}
