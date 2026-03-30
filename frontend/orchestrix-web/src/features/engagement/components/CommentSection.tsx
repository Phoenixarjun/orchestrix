'use client';

import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';

import { useEngagement } from '../hooks/useEngagement';
import { Comment } from '../types';
import { CommentInput } from './CommentInput';
import { CommentItem } from './CommentItem';
import { Loader2 } from 'lucide-react';

interface CommentSectionProps {
  productId: string;
}

export function CommentSection({ productId }: CommentSectionProps) {
  const { getTopLevelComments, postComment, loading } = useEngagement();
  
  const [comments, setComments] = useState<Comment[]>([]);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [hasMore, setHasMore] = useState(true);
  const [isInitializing, setIsInitializing] = useState(true);

  const fetchComments = useCallback(async (cursor?: string) => {
    const fetched = await getTopLevelComments(productId, cursor);
    
    if (fetched.length > 0) {
      setComments(prev => {
        // Merge without duplicates (important during React StrictMode double mounts)
        const existingIds = new Set(prev.map(c => c.id));
        const newComments = fetched.filter(c => !existingIds.has(c.id));
        return [...prev, ...newComments];
      });
      setNextCursor(fetched[fetched.length - 1].created_at);
      
      // Simple heuristic: If the API returned fewer than 10 comments (the limit), there are none left.
      if (fetched.length < 10) {
        setHasMore(false);
      }
    } else {
      setHasMore(false);
    }
  }, [productId, getTopLevelComments]);

  useEffect(() => {
    // Initial Load
    fetchComments().finally(() => setIsInitializing(false));
  }, [fetchComments]);

  const handlePostComment = async (content: string) => {
    const newComment = await postComment(productId, content);
    if (newComment) {
      toast.success('Comment posted successfully');
      // Optimistic Prepend
      setComments(prev => [newComment, ...prev]);
    } else {
      toast.error('Failed to post comment.');
    }
  };

  return (
    <section className="w-full max-w-4xl mx-auto py-8 text-zinc-900 dark:text-zinc-100">
      <h3 className="text-xl font-bold mb-6">Discussion</h3>
      
      {/* The Root Comment Input Box */}
      <div className="mb-10 p-6 bg-zinc-50 dark:bg-zinc-900/50 rounded-xl border border-zinc-200 dark:border-zinc-800">
        <CommentInput onSubmit={handlePostComment} />
      </div>

      {/* The Top-Level Thread List */}
      <div className="flex flex-col space-y-6">
        {isInitializing ? (
          <div className="flex justify-center py-10">
             <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
          </div>
        ) : comments.length === 0 ? (
          <div className="text-center py-12 text-zinc-500">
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

        {/* Load More Pagination */}
        {hasMore && comments.length > 0 && (
          <div className="flex justify-center pt-6 pb-2">
            <button
              onClick={() => fetchComments(nextCursor)}
              disabled={loading}
              className="px-6 py-2 rounded-full border border-zinc-200 dark:border-zinc-800 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50"
            >
              {loading ? 'Loading...' : 'Load more comments'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
