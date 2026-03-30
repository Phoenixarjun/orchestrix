'use client';

import { useState, useCallback } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { MessageCircle, Heart, Share2, MoreHorizontal } from 'lucide-react';
import { toast } from 'sonner';

import { Comment } from '../types';
import { useEngagement } from '../hooks/useEngagement';
import { CommentInput } from './CommentInput';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/Button';

interface CommentItemProps {
  comment: Comment;
  productId: string;
}

export function CommentItem({ comment: initialComment, productId }: CommentItemProps) {
  const [comment, setComment] = useState<Comment>(initialComment);
  const [replies, setReplies] = useState<Comment[]>([]);
  
  // UI states
  const [isReplying, setIsReplying] = useState(false);
  const [isLoadingReplies, setIsLoadingReplies] = useState(false);
  const [areRepliesVisible, setAreRepliesVisible] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  
  const { getThreadedReplies, postComment } = useEngagement();

  const handlePostReply = async (content: string) => {
    const newReply = await postComment(productId, content, comment.id);
    if (newReply) {
      toast.success('Reply posted!');
      setIsReplying(false);
      
      // Optimistic state updates
      setReplies((prev) => [newReply, ...prev]);
      setAreRepliesVisible(true);
      
      // Update local comment state to reflect new reply count
      setComment((prev) => ({
        ...prev,
        reply_count: prev.reply_count + 1
      }));
    } else {
      toast.error('Failed to post reply.');
    }
  };

  const loadReplies = useCallback(async () => {
    if (isLoadingReplies) return;
    setIsLoadingReplies(true);
    
    const fetchedReplies = await getThreadedReplies(comment.id, nextCursor);
    
    if (fetchedReplies.length > 0) {
      setReplies((prev) => {
        // Prevent duplicates in strict mode
        const newIds = new Set(fetchedReplies.map(r => r.id));
        const filteredPrev = prev.filter(r => !newIds.has(r.id));
        return [...filteredPrev, ...fetchedReplies];
      });
      // Use the created_at of the last loaded reply as the cursor
      setNextCursor(fetchedReplies[fetchedReplies.length - 1].created_at);
    }
    
    setAreRepliesVisible(true);
    setIsLoadingReplies(false);
  }, [comment.id, getThreadedReplies, isLoadingReplies, nextCursor]);

  return (
    <div className="flex gap-4 w-full">
      {/* Avatar Column */}
      <div className="flex flex-col items-center">
        <Avatar className="w-8 h-8 md:w-10 md:h-10 border border-zinc-200 dark:border-zinc-800">
          <AvatarFallback className="bg-zinc-100 dark:bg-zinc-800 text-xs text-zinc-600 dark:text-zinc-400">
             {comment.user_id.substring(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        {/* Thread Line - the core of the premium Reddit/Notion dark mode styling */}
        {(areRepliesVisible && replies.length > 0) && (
          <div className="w-px h-full bg-zinc-200 dark:bg-zinc-800 mt-2 hover:bg-zinc-400 dark:hover:bg-zinc-600 transition-colors mx-auto" />
        )}
      </div>

      {/* Content Column */}
      <div className="flex-1 pb-4">
        {/* Header */}
        <div className="flex items-center gap-2 mb-1">
          <span className="font-medium text-sm text-zinc-900 dark:text-zinc-100">
             User {comment.user_id.substring(0, 5)}...
          </span>
          <span className="text-xs text-zinc-500">•</span>
          <span className="text-xs text-zinc-500">
            {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
          </span>
        </div>

        {/* Body */}
        <div className="text-sm text-zinc-800 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">
          {comment.is_deleted ? <span className="italic text-zinc-500">[Deleted]</span> : comment.content}
        </div>

        {/* Actions Menu */}
        <div className="flex items-center gap-4 mt-3 text-zinc-500">
          <button className="flex items-center gap-1.5 text-xs hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
            <Heart size={14} /> {comment.upvote_count > 0 && comment.upvote_count}
          </button>
          
          <button 
            onClick={() => setIsReplying(!isReplying)}
            className="flex items-center gap-1.5 text-xs hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
          >
            <MessageCircle size={14} /> Reply
          </button>
          
          <button className="flex items-center gap-1.5 text-xs hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors ml-auto">
            <MoreHorizontal size={16} />
          </button>
        </div>

        {/* Active Reply Input Box */}
        {isReplying && (
          <div className="mt-4 pr-4">
             <CommentInput 
                onSubmit={handlePostReply} 
                placeholder={`Replying to user...`}
                autoFocus
             />
          </div>
        )}

        {/* View Replies Button (Lazy Loader) */}
        {(comment.reply_count > 0 && !areRepliesVisible) && (
          <button 
             onClick={loadReplies}
             disabled={isLoadingReplies}
             className="mt-3 text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-2 hover:underline"
          >
             {isLoadingReplies ? 'Loading...' : `View ${comment.reply_count} ${comment.reply_count === 1 ? 'reply' : 'replies'}`}
          </button>
        )}

        {/* The Threaded Nested Replies */}
        {areRepliesVisible && replies.length > 0 && (
          <div className="mt-4 space-y-4">
            {replies.map(reply => (
              <CommentItem 
                 key={reply.id} 
                 comment={reply} 
                 productId={productId} 
              />
            ))}
            
            {/* Threaded Load More */}
            {(replies.length < comment.reply_count) && (
              <button 
                onClick={loadReplies}
                className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300 py-2 pl-12"
              >
                Show more replies...
              </button>
            )}
           </div>
        )}
      </div>
    </div>
  );
}
