'use client';

import { useState, useCallback } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { MessageCircle, Heart, MoreHorizontal, ChevronDown, ChevronRight, Flag, Trash2, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

import { Comment } from '../types';
import { useEngagement } from '../hooks/useEngagement';
import { CommentInput } from './CommentInput';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/Button';

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Returns the user's profile image URL with a graceful DiceBear fallback. */
function getAvatarUrl(comment: Comment): string {
  if (comment.user?.profile_image_url) {
    return comment.user.profile_image_url;
  }
  // Fallback: deterministic DiceBear initials avatar seeded by user_id
  return `https://api.dicebear.com/7.x/initials/svg?seed=${comment.user_id}&backgroundType=gradientLinear&fontFamily=Helvetica`;
}

/** Returns the display name with a graceful fallback. */
function getDisplayName(comment: Comment): string {
  if (comment.user?.name && comment.user.name.trim()) {
    return comment.user.name;
  }
  return `Customer-${comment.user_id.substring(0, 4).toUpperCase()}`;
}

// ─── Component ───────────────────────────────────────────────────────────────

interface CommentItemProps {
  comment: Comment;
  productId: string;
  /** Depth level — controls indentation, max depth capped at 4 */
  depth?: number;
}

export function CommentItem({ comment: initialComment, productId, depth = 0 }: CommentItemProps) {
  const [comment, setComment] = useState<Comment>(initialComment);
  const [replies, setReplies] = useState<Comment[]>([]);

  // Interaction states
  const [isReplying, setIsReplying] = useState(false);
  const [isLoadingReplies, setIsLoadingReplies] = useState(false);
  const [areRepliesVisible, setAreRepliesVisible] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | undefined>();

  // Thread collapse state (Reddit-style)
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Upvote state
  const [hasUpvoted, setHasUpvoted] = useState(false);

  // Report Modal state
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportMessage, setReportMessage] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  // Delete Confirmation state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const { getThreadedReplies, postComment, upvoteComment, deleteComment, reportComment } = useEngagement();

  // ─── Derived display values ──────────────────────────────────────
  const avatarUrl = getAvatarUrl(comment);
  const displayName = getDisplayName(comment);
  const timeAgo = (() => {
    try {
      return formatDistanceToNow(new Date(comment.created_at), { addSuffix: true });
    } catch {
      return '';
    }
  })();

  // ─── Handlers ────────────────────────────────────────────────────
  const handlePostReply = async (content: string) => {
    const result = await postComment(productId, content, comment.id);
    if (!result) {
      toast.error('Failed to post reply.');
      return;
    }

    const { optimistic, resolved } = result;

    // 1. Optimistic prepend with real name/avatar from auth store.
    toast.success('Reply posted!');
    setIsReplying(false);
    setReplies((prev) => [optimistic, ...prev]);
    setAreRepliesVisible(true);
    setComment((prev) => ({ ...prev, reply_count: prev.reply_count + 1 }));

    // 2. Swap the temp optimistic row with the real server-confirmed reply.
    const real = await resolved;
    if (real) {
      setReplies((prev) => prev.map((r) => (r.id === optimistic.id ? real : r)));
    } else {
      // Rollback — remove optimistic row and revert counter.
      setReplies((prev) => prev.filter((r) => r.id !== optimistic.id));
      setComment((prev) => ({ ...prev, reply_count: Math.max(0, prev.reply_count - 1) }));
      toast.error('Reply could not be saved. Please try again.');
    }
  };


  const handleUpvote = async () => {
    if (hasUpvoted) return;
    // Save snapshot BEFORE optimistic update so we can rollback atomically.
    const prevComment = comment;
    const prevUpvoted = hasUpvoted;

    // Optimistic update
    setComment((prev) => ({ ...prev, upvote_count: prev.upvote_count + 1 }));
    setHasUpvoted(true);

    const success = await upvoteComment(comment.id);
    if (!success) {
      // Rollback to saved snapshot — no desync possible.
      setComment(prevComment);
      setHasUpvoted(prevUpvoted);
      toast.error('Failed to upvote. Please try again.');
    }
  };

  const handleConfirmDelete = async () => {
    // Snapshot current state BEFORE any optimistic mutation.
    // On failure we restore from this snapshot — guaranteeing no UI desync.
    const prevComment = comment;

    setIsDeleting(true);
    const { success, error } = await deleteComment(comment.id);
    setIsDeleting(false);

    if (success) {
      toast.success('Comment deleted.');
      // Apply state change only AFTER confirmed API success.
      setComment((prev) => ({ ...prev, is_deleted: true, content: '[Deleted]' }));
      setIsReplying(false);
      setIsDeleteModalOpen(false);
    } else {
      // Atomic rollback — UI is guaranteed to reflect server state.
      setComment(prevComment);
      toast.error(error || 'Failed to delete comment. You may not have permission.');
    }
  };

  const handleSubmitReport = async () => {
    if (!reportMessage.trim()) {
      toast.error('Please enter a reason for your report.');
      return;
    }
    setIsSubmittingReport(true);
    const success = await reportComment(comment.id, reportMessage);
    setIsSubmittingReport(false);
    if (success) {
      toast.success('Report submitted. Thank you for keeping our community safe.');
      setIsReportModalOpen(false);
      setReportMessage('');
    } else {
      toast.error('Failed to submit report. Please try again.');
    }
  };

  const loadReplies = useCallback(async () => {
    if (isLoadingReplies) return;
    setIsLoadingReplies(true);

    const fetchedReplies = await getThreadedReplies(comment.id, nextCursor);
    if (fetchedReplies.length > 0) {
      setReplies((prev) => {
        const newIds = new Set(fetchedReplies.map((r) => r.id));
        const filteredPrev = prev.filter((r) => !newIds.has(r.id));
        return [...filteredPrev, ...fetchedReplies];
      });
      setNextCursor(fetchedReplies[fetchedReplies.length - 1].created_at);
    }

    setAreRepliesVisible(true);
    setIsLoadingReplies(false);
  }, [comment.id, getThreadedReplies, isLoadingReplies, nextCursor]);

  // ─── Collapsed State ─────────────────────────────────────────────
  if (isCollapsed) {
    return (
      <div className="flex items-center gap-2 py-1 group">
        <img src={avatarUrl} alt={displayName} className="w-6 h-6 rounded-full flex-shrink-0 object-cover" />
        <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">{displayName}</span>
        <span className="text-xs text-zinc-400">•</span>
        <span className="text-xs text-zinc-400">{timeAgo}</span>
        <button
          onClick={() => setIsCollapsed(false)}
          className="flex items-center gap-1 text-xs text-blue-500 hover:text-blue-400 transition-colors ml-1"
        >
          <ChevronRight size={12} />
          <span>expand</span>
        </button>
        {comment.reply_count > 0 && (
          <span className="text-xs text-zinc-500">
            ({comment.reply_count} {comment.reply_count === 1 ? 'reply' : 'replies'} hidden)
          </span>
        )}
      </div>
    );
  }

  // ─── Full Expanded State ─────────────────────────────────────────
  return (
    <>
      <div className="flex gap-3 w-full">
        {/* Avatar + Collapsible Thread Line */}
        <div className="flex flex-col items-center flex-shrink-0">
          <img
            src={avatarUrl}
            alt={displayName}
            className="w-8 h-8 rounded-full border border-zinc-200 dark:border-zinc-700 object-cover"
          />
          {areRepliesVisible && replies.length > 0 && (
            <button
              onClick={() => setIsCollapsed(true)}
              className="w-px flex-1 min-h-[16px] mt-2 bg-zinc-200 dark:bg-zinc-800 hover:bg-blue-400 dark:hover:bg-blue-600 transition-colors duration-150 mx-auto rounded-full cursor-pointer"
              title="Collapse thread"
            />
          )}
        </div>

        {/* Content Column */}
        <div className="flex-1 min-w-0 pb-4">
          {/* Header Row */}
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="font-semibold text-sm text-zinc-900 dark:text-zinc-100">{displayName}</span>
            <span className="text-xs text-zinc-400">•</span>
            <span className="text-xs text-zinc-500">{timeAgo}</span>

            {/* Collapse [-] button */}
            <button
              onClick={() => setIsCollapsed(true)}
              className="ml-1 text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors font-mono"
              title="Collapse"
            >
              [−]
            </button>

            {/* Three-dot Menu */}
            <div className="ml-auto">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="p-1 rounded text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
                    <MoreHorizontal size={14} />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-[140px]">
                  {/* Report — opens the modal */}
                  <DropdownMenuItem
                    onClick={() => setIsReportModalOpen(true)}
                    className="gap-2 cursor-pointer"
                  >
                    <Flag size={13} />
                    Report
                  </DropdownMenuItem>

                  {/* Delete — Opens the confirmation modal */}
                  {!comment.is_deleted && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onSelect={() => setIsDeleteModalOpen(true)}
                        variant="destructive"
                        className="gap-2 cursor-pointer"
                      >
                        <Trash2 size={13} />
                        Delete
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Comment Body */}
          <div className="text-sm text-zinc-800 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed mb-3">
            {comment.is_deleted ? (
              <span className="italic text-zinc-400 dark:text-zinc-500">[Deleted]</span>
            ) : (
              comment.content
            )}
          </div>

          {/* Action Row */}
          {!comment.is_deleted && (
            <div className="flex items-center gap-5 text-zinc-500">
              {/* Upvote */}
              <button
                onClick={handleUpvote}
                disabled={hasUpvoted}
                className={`flex items-center gap-1.5 text-xs font-medium transition-colors ${
                  hasUpvoted ? 'text-red-500 cursor-default' : 'hover:text-red-500'
                }`}
              >
                <Heart size={13} className={hasUpvoted ? 'fill-red-500' : ''} />
                {comment.upvote_count > 0 && <span>{comment.upvote_count}</span>}
              </button>

              {/* Reply */}
              <button
                onClick={() => setIsReplying((v) => !v)}
                className="flex items-center gap-1.5 text-xs font-medium hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
              >
                <MessageCircle size={13} />
                Reply
              </button>
            </div>
          )}

          {/* Reply Input */}
          {isReplying && (
            <div className="mt-3">
              <CommentInput
                onSubmit={handlePostReply}
                placeholder={`Replying to ${displayName}...`}
                autoFocus
              />
            </div>
          )}

          {/* Lazy-load Replies Button */}
          {comment.reply_count > 0 && !areRepliesVisible && (
            <button
              onClick={loadReplies}
              disabled={isLoadingReplies}
              className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-60"
            >
              <ChevronDown size={12} />
              {isLoadingReplies
                ? 'Loading...'
                : `${comment.reply_count} ${comment.reply_count === 1 ? 'reply' : 'replies'}`}
            </button>
          )}

          {/* Nested Replies — capped at depth 4 */}
          {areRepliesVisible && replies.length > 0 && (
            <div className="mt-4 space-y-4 border-l-2 border-zinc-200 dark:border-zinc-800 ml-1 pl-4">
              {replies.map((reply) =>
                depth < 4 ? (
                  <CommentItem
                    key={reply.id}
                    comment={reply}
                    productId={productId}
                    depth={depth + 1}
                  />
                ) : (
                  <div key={reply.id} className="text-xs text-blue-500 hover:underline cursor-pointer">
                    ↳ Continue thread…
                  </div>
                )
              )}

              {replies.length < comment.reply_count && (
                <button
                  onClick={loadReplies}
                  disabled={isLoadingReplies}
                  className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300 disabled:opacity-50"
                >
                  {isLoadingReplies ? 'Loading...' : 'Show more replies…'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ─── Report Modal ─────────────────────────────────────────── */}
      <Dialog open={isReportModalOpen} onOpenChange={setIsReportModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Flag size={16} className="text-amber-500" />
              Report Comment
            </DialogTitle>
            <DialogDescription>
              Help us understand the issue. Our moderation team reviews all reports within 24 hours.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 space-y-4">
            {/* Quoted comment preview */}
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900/50 p-3">
              <p className="text-xs text-zinc-500 mb-1.5 font-medium">Reporting comment by {displayName}</p>
              <p className="text-sm text-zinc-700 dark:text-zinc-300 line-clamp-3 italic">
                "{comment.content}"
              </p>
            </div>

            {/* Reason textarea */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                Reason <span className="text-red-500">*</span>
              </label>
              <Textarea
                placeholder="Describe why this comment violates community guidelines…"
                value={reportMessage}
                onChange={(e) => setReportMessage(e.target.value)}
                className="min-h-[100px] resize-none text-sm"
                maxLength={1000}
                autoFocus
              />
              <p className="text-xs text-zinc-400 text-right">{reportMessage.length} / 1000</p>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                variant="ghost"
                onClick={() => { setIsReportModalOpen(false); setReportMessage(''); }}
                disabled={isSubmittingReport}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSubmitReport}
                disabled={isSubmittingReport || !reportMessage.trim()}
                className="bg-amber-500 hover:bg-amber-600 text-white"
              >
                {isSubmittingReport ? 'Submitting…' : 'Submit Report'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      {/* ─── Delete Confirmation Modal ─────────────────────────── */}
      <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle size={18} className="text-red-500" />
              Delete Comment
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this comment? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center justify-end gap-3 mt-4">
            <Button
              variant="outline"
              onClick={() => setIsDeleteModalOpen(false)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
