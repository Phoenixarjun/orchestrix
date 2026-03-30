'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Heart, Bookmark, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { useEngagement } from '../hooks/useEngagement';

interface EngagementBarProps {
  productId: string;
}

export function EngagementBar({ productId }: EngagementBarProps) {
  const { getProductStats, setLike, setFavorite, shareProduct } = useEngagement();
  
  const [likes, setLikes] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [isFavorited, setIsFavorited] = useState(false);
  
  // Ref to hold debounce timeouts
  const debounceTimers = useRef<{ [key: string]: NodeJS.Timeout }>({});

  useEffect(() => {
    // Fetch initial stats
    getProductStats(productId).then((stats) => {
      if (stats) {
        setLikes(stats.total_likes);
        // Note: For a fully "hasLiked" or "hasFavorited" initial state, 
        // the backend GET /stats endpoint might need to include user-specific context,
        // or a separate endpoint is hit. Here we will start them false unless populated.
      }
    });

    return () => {
      // Clear any pending debounces on unmount
      Object.values(debounceTimers.current).forEach(clearTimeout);
    };
  }, [productId, getProductStats]);

  const handleToggleLike = useCallback(() => {
    // 1. Optimistic UI Update
    const newState = !isLiked;
    setIsLiked(newState);
    setLikes((prev) => (newState ? prev + 1 : prev - 1));

    // 2. Clear old timer
    if (debounceTimers.current['like']) {
      clearTimeout(debounceTimers.current['like']);
    }

    // 3. Set new timer to actually fire to the backend
    debounceTimers.current['like'] = setTimeout(async () => {
      const success = await setLike(productId, newState);
      if (!success) {
        // Revert on failure
        toast.error('Failed to update like status');
        setIsLiked(!newState);
        setLikes((prev) => (!newState ? prev + 1 : prev - 1));
      }
    }, 500); // 500ms debounce
  }, [isLiked, productId, setLike]);

  const handleToggleFavorite = useCallback(() => {
    const newState = !isFavorited;
    setIsFavorited(newState);

    if (debounceTimers.current['favorite']) {
      clearTimeout(debounceTimers.current['favorite']);
    }

    debounceTimers.current['favorite'] = setTimeout(async () => {
      const success = await setFavorite(productId, newState);
      if (!success) {
        toast.error('Failed to update favorite status');
        setIsFavorited(!newState);
      }
    }, 500);
  }, [isFavorited, productId, setFavorite]);

  const handleShare = useCallback(async () => {
    // 1. Copy to clipboard
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Link Copied to clipboard!');
    } catch {
      toast.error('Failed to copy link');
    }

    // 2. Fire backend analytics
    shareProduct(productId);
  }, [productId, shareProduct]);

  return (
    <div className="flex items-center gap-6 py-4 px-2 text-zinc-600 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
      <button
        onClick={handleToggleLike}
        className="flex items-center gap-2 hover:text-red-500 transition-colors group"
      >
        <Heart 
          size={24} 
          className={`transition-all ${isLiked ? 'fill-red-500 text-red-500 scale-110' : 'group-active:scale-95'}`} 
        />
        <span className="font-medium text-sm select-none">{likes}</span>
      </button>

      <button
        onClick={handleToggleFavorite}
        className="flex items-center gap-2 hover:text-blue-500 transition-colors group"
      >
        <Bookmark 
          size={24} 
          className={`transition-all ${isFavorited ? 'fill-blue-500 text-blue-500 scale-110' : 'group-active:scale-95'}`} 
        />
      </button>

      <button
        onClick={handleShare}
        className="flex items-center gap-2 hover:text-green-500 transition-colors group ml-auto"
      >
        <Share2 size={24} className="group-active:scale-95 transition-transform" />
      </button>
    </div>
  );
}
