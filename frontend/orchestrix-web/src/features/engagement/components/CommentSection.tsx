'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { Loader2, RefreshCw } from 'lucide-react';

import { useEngagement } from '../hooks/useEngagement';
import { Comment } from '../types';
import { CommentInput } from './CommentInput';
import { CommentItem } from './CommentItem';

const POLL_INTERVAL_MS = 60_000; // 60 seconds — real-time feel without WebSocket overhead
const PAGE_LIMIT = 10;

interface CommentSectionProps {
  productId: string;
}

export function CommentSection({ productId }: CommentSectionProps) {
  const { getTopLevelComments, postComment, loading } = useEngagement();

  const [comments, setComments] = useState<Comment[]>([]);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [hasMore, setHasMore] = useState(true);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isPolling, setIsPolling] = useState(false);

  // Track whether we are on a "fresh first page" vs. paginating
  const isFirstPage = useRef(true);

  // ─── Core Fetcher ───────────────────────────────────────────────
  const fetchComments = useCallback(
    async (cursor?: string, silent = false) => {
      if (!silent) { /* loading indicator shown via isInitializing */ }

      const fetched = await getTopLevelComments(productId, cursor);

      if (!cursor) {
        // First page / poll refresh — replace with fresh data, but preserve any
        // comments the user just posted (they have a very recent created_at).
        setComments((prev) => {
          const fetchedIds = new Set(fetched.map((c) => c.id));
          // Keep optimistically-added comments that aren't in the fresh batch yet
          const localOnly = prev.filter((c) => !fetchedIds.has(c.id));
          return [...localOnly, ...fetched];
        });
        isFirstPage.current = true;
      } else {
        // "Load more" — append and deduplicate
        setComments((prev) => {
          const existingIds = new Set(prev.map((c) => c.id));
          const newComments = fetched.filter((c) => !existingIds.has(c.id));
          return [...prev, ...newComments];
        });
      }

      if (fetched.length > 0) {
        setNextCursor(fetched[fetched.length - 1].created_at);
      }
      setHasMore(fetched.length >= PAGE_LIMIT);
    },
    [productId, getTopLevelComments]
  );

  // ─── Initial Load ───────────────────────────────────────────────
  useEffect(() => {
    fetchComments().finally(() => setIsInitializing(false));
  }, [fetchComments]);

  // ─── Polling (SWR-style, manual interval) ──────────────────────
  useEffect(() => {
    const interval = setInterval(async () => {
      setIsPolling(true);
      await fetchComments(undefined, true); // silent refresh of first page
      setIsPolling(false);
    }, POLL_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [fetchComments]);

  // ─── Post Comment ───────────────────────────────────────────────
  const handlePostComment = async (content: string) => {
    const result = await postComment(productId, content);
    if (!result) {
      toast.error('Failed to post comment. Are you logged in?');
      return;
    }

    const { optimistic, resolved } = result;

    // 1. Instantly prepend with real name/avatar from auth store — zero latency.
    toast.success('Comment posted!');
    setComments((prev) => [optimistic, ...prev]);

    // 2. Await the real backend response and swap the optimistic row.
    const real = await resolved;
    if (real) {
      // Swap: replace the temp-ID row with the server-confirmed comment.
      setComments((prev) => prev.map((c) => (c.id === optimistic.id ? real : c)));
    } else {
      // Backend failed — remove the optimistic row to avoid stale state.
      setComments((prev) => prev.filter((c) => c.id !== optimistic.id));
      toast.error('Comment could not be saved. Please try again.');
    }
  };

  // ─── Load More ──────────────────────────────────────────────────
  const handleLoadMore = () => {
    fetchComments(nextCursor);
  };

  // ─── Render ─────────────────────────────────────────────────────
  return (
    <section className="w-full max-w-4xl mx-auto py-8 text-zinc-900 dark:text-zinc-100">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-bold">Discussion</h3>
        {/* Subtle polling indicator */}
        {isPolling && (
          <span className="flex items-center gap-1.5 text-xs text-zinc-400 animate-pulse">
            <RefreshCw size={11} className="animate-spin" />
            Refreshing…
          </span>
        )}
      </div>

      {/* Comment Input */}
      <div className="mb-10 p-6 bg-zinc-50 dark:bg-zinc-900/50 rounded-xl border border-zinc-200 dark:border-zinc-800">
        <CommentInput onSubmit={handlePostComment} />
      </div>

      {/* Thread List */}
      <div className="flex flex-col space-y-6">
        {isInitializing ? (
          <div className="flex justify-center py-10">
            <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
          </div>
        ) : comments.length === 0 ? (
          <div className="text-center py-12 text-zinc-500 text-sm">
            No comments yet. Be the first to start the discussion!
          </div>
        ) : (
          comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              productId={productId}
            />
          ))
        )}

        {/* Load More */}
        {hasMore && comments.length > 0 && (
          <div className="flex justify-center pt-6 pb-2">
            <button
              onClick={handleLoadMore}
              disabled={loading}
              className="px-6 py-2 rounded-full border border-zinc-200 dark:border-zinc-800 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <Loader2 size={13} className="animate-spin" />
                  Loading…
                </span>
              ) : (
                'Load more comments'
              )}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
