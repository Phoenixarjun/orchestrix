import { useState, useCallback } from 'react';
import { secureFetch } from '@/lib/api/apiClient';
import { Comment, EngagementStats } from '../types';
import { useAuthStore } from '@/features/auth/store/authStore';

// The Go backend is routed through Spring Boot API Gateway
const BASE_URL = `${process.env.NEXT_PUBLIC_API_GATEWAY_URL ?? 'http://localhost:8000'}/api/v1/engagement`;

export function useEngagement() {
  const [loading, setLoading] = useState(false);

  // Stats
  const getProductStats = useCallback(async (productId: string): Promise<EngagementStats | null> => {
    try {
      const res = await secureFetch(`${BASE_URL}/products/${productId}/stats`);
      if (!res.ok) throw new Error('Failed to fetch stats');
      const json = await res.json();
      return json.data;
    } catch (err) {
      console.error(err);
      return null;
    }
  }, []);

  // Post Like
  const setLike = useCallback(async (productId: string, state: boolean): Promise<boolean> => {
    try {
      const method = state ? 'POST' : 'DELETE';
      const res = await secureFetch(`${BASE_URL}/products/${productId}/like`, { method });
      return res.ok;
    } catch (err) {
      console.error(err);
      return false;
    }
  }, []);

  // Post Favorite
  const setFavorite = useCallback(async (productId: string, state: boolean): Promise<boolean> => {
    try {
      const method = state ? 'POST' : 'DELETE';
      const res = await secureFetch(`${BASE_URL}/products/${productId}/favorite`, { method });
      return res.ok;
    } catch (err) {
      console.error(err);
      return false;
    }
  }, []);

  // Share Product
  const shareProduct = useCallback(async (productId: string): Promise<boolean> => {
    try {
      const res = await secureFetch(`${BASE_URL}/products/${productId}/share`, { method: 'POST' });
      return res.ok;
    } catch (err) {
      console.error(err);
      return false;
    }
  }, []);

  // Comments
  const getTopLevelComments = useCallback(async (productId: string, cursor?: string): Promise<Comment[]> => {
    setLoading(true);
    try {
      let url = `${BASE_URL}/products/${productId}/comments?limit=10`;
      if (cursor) url += `&cursor=${encodeURIComponent(cursor)}`;
      const res = await secureFetch(url);
      if (!res.ok) throw new Error('Failed to fetch comments');
      const json = await res.json();
      return json.data || [];
    } catch (err) {
      console.error(err);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const getThreadedReplies = useCallback(async (parentId: string, cursor?: string): Promise<Comment[]> => {
    try {
      let url = `${BASE_URL}/comments/${parentId}/replies?limit=10`;
      if (cursor) url += `&cursor=${encodeURIComponent(cursor)}`;
      const res = await secureFetch(url);
      if (!res.ok) throw new Error('Failed to fetch replies');
      const json = await res.json();
      return json.data || [];
    } catch (err) {
      console.error(err);
      return [];
    }
  }, []);

  /**
   * Posts a new comment.
   * Returns:
   *   - `optimistic`: Instantly-built Comment from Auth Store data for zero-latency prepend.
   *   - `resolved`:   Promise<Comment | null> from the backend. Caller swaps optimistic → resolved.
   *
   * If the user is not authenticated, returns null (caller should gate behind auth check).
   */
  const postComment = useCallback(async (
    productId: string,
    content: string,
    parentId?: string | null
  ): Promise<{ optimistic: Comment; resolved: Promise<Comment | null> } | null> => {
    const authState = useAuthStore.getState();
    const currentUser = authState.user;
    const profileImageUrl = authState.profileImageUrl;

    if (!currentUser) return null;

    // Build an instant optimistic comment using cached auth data.
    // Use a temp ID so CommentSection can identify and swap it later.
    const tempId = `optimistic-${Date.now()}`;
    const optimistic: Comment = {
      id: tempId,
      product_id: productId,
      user_id: currentUser.id,
      content,
      parent_id: parentId ?? undefined,
      root_id: undefined,
      reply_count: 0,
      upvote_count: 0,
      is_deleted: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      // Inject from Auth Store for instant name/avatar — the key Mutation/Query symmetry fix.
      user: {
        auth_id: currentUser.id,
        // Use the email prefix as the display name until the backend resolves with full name.
        name: currentUser.email.split('@')[0],
        email: currentUser.email,
        profile_image_url: profileImageUrl ?? '',
      },
    };

    // Fire the real API call as a Promise the caller awaits separately.
    const resolved = (async (): Promise<Comment | null> => {
      try {
        const res = await secureFetch(`${BASE_URL}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            product_id: productId,
            content,
            parent_id: parentId || undefined,
          }),
        });
        if (!res.ok) throw new Error('Failed to post comment');
        const json = await res.json();
        return json.data as Comment;
      } catch (err) {
        console.error('[postComment] API error:', err);
        return null;
      }
    })();

    return { optimistic, resolved };
  }, []);

  const upvoteComment = useCallback(async (commentId: string): Promise<boolean> => {
    try {
      const res = await secureFetch(`${BASE_URL}/comments/${commentId}/upvote`, { method: 'POST' });
      return res.ok;
    } catch (err) {
      console.error(err);
      return false;
    }
  }, []);

  const deleteComment = useCallback(async (commentId: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await secureFetch(`${BASE_URL}/comments/${commentId}`, { method: 'DELETE' });
      if (res.ok) return { success: true };
      const json = await res.json();
      return { success: false, error: json.error || 'Failed to delete comment' };
    } catch (err) {
      console.error(err);
      return { success: false, error: 'Network error or service unreachable' };
    }
  }, []);

  const reportComment = useCallback(async (commentId: string, message: string): Promise<boolean> => {
    try {
      const res = await secureFetch(`${BASE_URL}/comments/${commentId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      return res.ok;
    } catch (err) {
      console.error(err);
      return false;
    }
  }, []);

  return {
    loading,
    getProductStats,
    setLike,
    setFavorite,
    shareProduct,
    getTopLevelComments,
    getThreadedReplies,
    postComment,
    upvoteComment,
    deleteComment,
    reportComment,
  };
}
