'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FAQItem {
  question: string;
  answer: string;
  category?: string;
}

const faqData: FAQItem[] = [
  {
    question: 'How long does it take to get a response to my ticket?',
    answer: 'Our support team typically responds within 24 hours during business days. For urgent issues related to active orders, please select the appropriate category to ensure faster handling.',
    category: 'General',
  },
  {
    question: 'How can I track my refund status?',
    answer: 'Once a refund is approved, it takes 3-5 business days to process. The refund will be returned to your original payment method. You can check your ticket status here or wait for email updates.',
    category: 'Refunds',
  },
  {
    question: 'What happens to my ticket if I don\'t respond?',
    answer: 'Your ticket will remain open until resolved. If we need additional information, we\'ll send follow-up messages. If there\'s no response for 7 days, we may mark the ticket as resolved based on the information provided.',
    category: 'General',
  },
  {
    question: 'Can I cancel my support ticket?',
    answer: 'Yes, you can cancel an open ticket by contacting our support team. However, resolved tickets cannot be reopened. If your issue persists, please create a new ticket.',
    category: 'General',
  },
  {
    question: 'What information should I include in my ticket?',
    answer: 'For the fastest resolution, please include: your order number (if applicable), a clear description of the issue, when the issue occurred, and any relevant screenshots or documents.',
    category: 'Tips',
  },
  {
    question: 'How do I know if my issue is related to an order?',
    answer: 'If your issue involves a specific product you purchased, a delivery problem, or a payment discrepancy, it\'s related to an order. You can find your order ID in your order confirmation email.',
    category: 'Orders',
  },
];

export function HelpCenterFAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggleItem = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  // Group FAQs by category
  const categories = [...new Set(faqData.map((item) => item.category))];

  return (
    <div className="space-y-6">
      {/* Category Pills */}
      <div className="flex flex-wrap gap-2">
        {categories.map((category) => (
          <span
            key={category}
            className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground"
          >
            {category}
          </span>
        ))}
      </div>

      {/* FAQ Accordion */}
      <div className="space-y-2">
        {faqData.map((item, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-lg border border-border bg-card"
          >
            <button
              type="button"
              onClick={() => toggleItem(index)}
              className="flex w-full items-center justify-between px-4 py-4 text-left hover:bg-muted/30 transition-colors"
            >
              <span className="pr-4 text-sm font-medium text-foreground">{item.question}</span>
              {openIndex === index ? (
                <ChevronUp className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
              )}
            </button>
            <div
              className={cn(
                'overflow-hidden transition-all duration-300',
                openIndex === index ? 'max-h-96' : 'max-h-0'
              )}
            >
              <div className="border-t border-border/50 px-4 py-4">
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {item.answer}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Contact CTA */}
      <div className="rounded-lg border border-brand-accent/20 bg-brand-accent/5 p-6 text-center">
        <h3 className="text-sm font-semibold text-foreground">Still need help?</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Can&apos;t find what you&apos;re looking for? Submit a ticket and our team will assist you.
        </p>
      </div>
    </div>
  );
}
