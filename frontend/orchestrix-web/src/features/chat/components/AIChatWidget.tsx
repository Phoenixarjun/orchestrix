"use client";

import React, { useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { ChatWindow } from './ChatWindow';

export const AIChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {/* Sliding Window */}
      <div 
        className={`transition-all duration-300 origin-bottom-right mb-4 ${
          isOpen ? 'scale-100 opacity-100 transform translate-y-0' : 'scale-90 opacity-0 pointer-events-none transform translate-y-4'
        }`}
      >
        {isOpen && <ChatWindow onClose={() => setIsOpen(false)} />}
      </div>

      {/* FAB Toggle */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`group flex items-center justify-center w-14 h-14 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 transform active:scale-95 border ${
          isOpen ? 'bg-muted hover:bg-muted/80 rotate-12 scale-90 text-muted-foreground border-border' : 'bg-primary hover:bg-primary/90 text-primary-foreground hover:scale-105 border-primary/20'
        }`}
        aria-label="Toggle Orchestrix AI Chat"
      >
        <MessageSquareText className={`w-6 h-6 transition-transform duration-300 ${isOpen ? 'rotate-12 opacity-80' : 'group-hover:animate-pulse'}`} />
        
        {/* Subtle glow effect when closed */}
        {!isOpen && (
          <div className="absolute inset-0 rounded-full bg-primary opacity-20 blur-xl animate-pulse -z-10" />
        )}
      </button>
    </div>
  );
};
