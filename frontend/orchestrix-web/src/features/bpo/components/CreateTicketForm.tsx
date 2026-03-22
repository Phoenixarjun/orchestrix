'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { cn } from '@/lib/utils';
import { TicketCategory, TICKET_CATEGORY_LABELS } from '../types/bpo.types';

const ticketSchema = z.object({
  category: z.nativeEnum(TicketCategory, {
    error: 'Please select a category',
  }),
  subject: z
    .string()
    .min(5, 'Subject must be at least 5 characters')
    .max(100, 'Subject cannot exceed 100 characters'),
  description: z
    .string()
    .min(20, 'Description must be at least 20 characters')
    .max(2000, 'Description cannot exceed 2000 characters'),
  orderId: z.string().optional(),
});

type TicketFormData = z.infer<typeof ticketSchema>;

interface CreateTicketFormProps {
  onSubmit: (data: TicketFormData) => Promise<boolean>;
  isSubmitting?: boolean;
  className?: string;
}

export function CreateTicketForm({
  onSubmit,
  isSubmitting = false,
  className,
}: CreateTicketFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isDirty },
  } = useForm<TicketFormData>({
    resolver: zodResolver(ticketSchema),
    defaultValues: {
      category: undefined,
      subject: '',
      description: '',
      orderId: '',
    },
  });

  const selectedCategory = watch('category');
  const descriptionLength = watch('description')?.length || 0;

  const handleFormSubmit = async (data: TicketFormData) => {
    const success = await onSubmit(data);
    if (success) {
      reset();
    }
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className={cn('space-y-6', className)}>
      {/* Category Selection */}
      <div className="space-y-2">
        <label htmlFor="category" className="text-sm font-medium text-foreground">
          Category <span className="text-destructive">*</span>
        </label>
        <select
          id="category"
          {...register('category')}
          className={cn(
            'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
            errors.category && 'border-destructive focus-visible:ring-destructive'
          )}
        >
          <option value="">Select a category</option>
          {Object.entries(TICKET_CATEGORY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {errors.category && (
          <p className="flex items-center gap-1 text-xs text-destructive">
            <AlertCircle className="h-3 w-3" />
            {errors.category.message}
          </p>
        )}
      </div>

      {/* Subject */}
      <div className="space-y-2">
        <label htmlFor="subject" className="text-sm font-medium text-foreground">
          Subject <span className="text-destructive">*</span>
        </label>
        <Input
          id="subject"
          {...register('subject')}
          placeholder="Brief summary of your issue"
          maxLength={100}
          error={errors.subject?.message}
        />
        <p className="text-xs text-muted-foreground">
          {watch('subject')?.length || 0}/100 characters
        </p>
      </div>

      {/* Description */}
      <div className="space-y-2">
        <label htmlFor="description" className="text-sm font-medium text-foreground">
          Description <span className="text-destructive">*</span>
        </label>
        <textarea
          id="description"
          {...register('description')}
          rows={6}
          className={cn(
            'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-none',
            errors.description && 'border-destructive focus-visible:ring-destructive'
          )}
          placeholder="Please describe your issue in detail. Include any relevant order numbers, product names, or dates..."
        />
        <div className="flex items-center justify-between">
          {errors.description && (
            <p className="flex items-center gap-1 text-xs text-destructive">
              <AlertCircle className="h-3 w-3" />
              {errors.description.message}
            </p>
          )}
          <p className={cn('text-xs ml-auto', descriptionLength > 2000 ? 'text-destructive' : 'text-muted-foreground')}>
            {descriptionLength}/2000 characters
          </p>
        </div>
      </div>

      {/* Order ID (Optional) */}
      <div className="space-y-2">
        <label htmlFor="orderId" className="text-sm font-medium text-foreground">
          Related Order ID <span className="text-muted-foreground">(Optional)</span>
        </label>
        <Input
          id="orderId"
          {...register('orderId')}
          placeholder="e.g., ORD-12345678"
          disabled={isSubmitting}
        />
        <p className="text-xs text-muted-foreground">
          If your issue is related to a specific order, please provide the order ID.
        </p>
      </div>

      {/* Submit Button */}
      <Button
        type="submit"
        className="w-full"
        disabled={isSubmitting || !isDirty}
      >
        {isSubmitting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Submitting...
          </>
        ) : (
          <>
            <Send className="mr-2 h-4 w-4" />
            Submit Ticket
          </>
        )}
      </Button>
    </form>
  );
}
