'use client';

import { useState } from 'react';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

interface CommentInputProps {
  onSubmit: (content: string) => Promise<void>;
  placeholder?: string;
  autoFocus?: boolean;
}

export function CommentInput({ onSubmit, placeholder = 'Add a comment...', autoFocus = false }: CommentInputProps) {
  const [content, setContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Hydration-safe auth check
  const { isHydrated, isAuthenticated, profileImageUrl, user } = useAuthHydration();

  if (!isHydrated) return null; // Avoid SSR hydration mismatches

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !isAuthenticated) return;
    
    setIsSubmitting(true);
    try {
      await onSubmit(content);
      setContent('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getInitials = (email?: string) => {
    if (!email) return 'U';
    return email.substring(0, 2).toUpperCase();
  };

  return (
    <form onSubmit={handleSubmit} className="flex gap-4 w-full">
      <Avatar className="w-10 h-10 border border-zinc-200 dark:border-zinc-800">
        <AvatarImage src={profileImageUrl || ''} />
        <AvatarFallback className="bg-zinc-100 dark:bg-zinc-800 text-sm font-medium">
          {isAuthenticated ? getInitials(user?.email) : '?'}
        </AvatarFallback>
      </Avatar>

      <div className="flex-1 space-y-3">
        <Textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={isAuthenticated ? placeholder : 'Log in to comment'}
          disabled={!isAuthenticated || isSubmitting}
          autoFocus={autoFocus}
          className="resize-none min-h-[80px] focus-visible:ring-1 focus-visible:ring-zinc-400 dark:focus-visible:ring-zinc-600 dark:bg-zinc-900"
        />
        <div className="flex justify-end">
          <Button 
            type="submit" 
            disabled={!content.trim() || !isAuthenticated || isSubmitting}
            className="w-full sm:w-auto"
            variant={isAuthenticated ? "default" : "secondary"}
          >
            {isSubmitting ? 'Posting...' : (isAuthenticated ? 'Post Comment' : 'Log in required')}
          </Button>
        </div>
      </div>
    </form>
  );
}
