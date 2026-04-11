'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { ResolveTicketRequest } from '../types/bpo.types';
import { useBpoStore } from '@/features/bpo';

const resolutionSchema = z.object({
  resolutionNote: z
    .string()
    .min(10, 'Resolution note must be at least 10 characters')
    .max(2000, 'Resolution note cannot exceed 2000 characters'),
  issueRefund: z.boolean(),
});

type ResolutionFormData = z.infer<typeof resolutionSchema>;

const resolutionFormDataDefault: ResolutionFormData = {
  resolutionNote: '',
  issueRefund: false,
};

interface ResolutionFormProps {
  ticketId: string;
  hasOrder: boolean;
  onSubmit: (data: ResolveTicketRequest) => Promise<boolean>;
  isSubmitting?: boolean;
  className?: string;
}

export function ResolutionForm({
  ticketId,
  hasOrder,
  onSubmit,
  isSubmitting = false,
  className,
}: ResolutionFormProps) {
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const { activeTicket, clearInteractionLogs } = useBpoStore();

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isDirty },
  } = useForm<ResolutionFormData>({
    resolver: zodResolver(resolutionSchema),
    defaultValues: resolutionFormDataDefault,
  });

  const issueRefund = watch('issueRefund') ?? false;

  const handleFormSubmit = async (data: ResolutionFormData) => {
    const logs = activeTicket?.interactionLogs || [];
    
    const auditTrail = logs.map(log => 
      `[${log.type}] ${new Date(log.timestamp).toLocaleString()}: ${log.notes}`
    ).join('\n');
    
    const fullNote = auditTrail 
      ? `=== INTERACTION LOG ===\n${auditTrail}\n\n=== RESOLUTION ===\n${data.resolutionNote}`
      : data.resolutionNote;

    const success = await onSubmit({
      resolutionNote: fullNote,
      issueRefund: data.issueRefund ?? false,
    });

    if (success) {
      setSubmitSuccess(true);
      clearInteractionLogs(ticketId);
      reset();
    }
  };

  if (submitSuccess) {
    return (
      <div className={cn('rounded-lg border border-green-500/20 bg-green-500/10 p-6 text-center', className)}>
        <CheckCircle2 className="mx-auto h-12 w-12 text-green-500 mb-3" />
        <h3 className="text-lg font-semibold text-foreground">Ticket Resolved</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          The ticket has been successfully resolved.
        </p>
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => setSubmitSuccess(false)}
        >
          Resolve Another
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className={cn('space-y-6', className)}>
      {/* Resolution Notes */}
      <div className="space-y-2">
        <label htmlFor="resolutionNote" className="text-sm font-medium text-foreground">
          Resolution Notes <span className="text-destructive">*</span>
        </label>
        <textarea
          id="resolutionNote"
          {...register('resolutionNote')}
          rows={6}
          className={cn(
            'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-none',
            errors.resolutionNote && 'border-destructive focus-visible:ring-destructive'
          )}
          placeholder="Describe the resolution steps taken to address the customer's issue..."
        />
        {errors.resolutionNote && (
          <p className="flex items-center gap-1 text-xs text-destructive">
            <AlertCircle className="h-3 w-3" />
            {errors.resolutionNote.message}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Minimum 10 characters. Be detailed for audit purposes.
        </p>
      </div>

      {/* Refund Option */}
      {hasOrder && (
        <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
          <div className="flex items-start gap-3">
            <Checkbox
              id="issueRefund"
              {...register('issueRefund')}
              className="mt-0.5"
            />
            <div className="space-y-1">
              <label htmlFor="issueRefund" className="text-sm font-medium text-foreground cursor-pointer">
                Issue Refund to Customer
              </label>
              <p className="text-xs text-muted-foreground">
                This will trigger a refund through the Saga Orchestrator. The refund will be processed within 3-5 business days.
              </p>
            </div>
          </div>
          {issueRefund && (
            <div className="rounded-md border border-amber-500/20 bg-amber-500/10 p-3">
              <p className="text-xs text-amber-600 dark:text-amber-400">
                <strong>Warning:</strong> Issuing a refund is irreversible. The amount will be returned to the customer's original payment method.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Submit Button */}
      <Button
        type="submit"
        className="w-full"
        disabled={isSubmitting || !isDirty}
        variant={issueRefund ? 'destructive' : 'default'}
      >
        {isSubmitting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Processing...
          </>
        ) : issueRefund ? (
          'Resolve & Issue Refund'
        ) : (
          'Resolve Ticket'
        )}
      </Button>
    </form>
  );
}
