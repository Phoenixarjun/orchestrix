/**
 * useBpoSocket.ts
 *
 * Exposes the global WebSocket connection injected by BpoSocketProvider.
 * This ensures that LiveChatArea seamlessly connects without duplicating Stomp instances.
 */
'use client';

import { useBpoSocketContext } from '../context/BpoSocketProvider';

export function useBpoSocket() {
  return useBpoSocketContext();
}
