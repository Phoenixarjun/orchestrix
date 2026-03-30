import { useState, useCallback, useRef } from 'react';
import { secureFetch } from '@/lib/api/apiClient';
import { Comment, EngagementStats } from '../types';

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

  const postComment = useCallback(async (productId: string, content: string, parentId?: string | null): Promise<Comment | null> => {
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
      return json.data;
    } catch (err) {
      console.error(err);
      return null;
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
  };
}
