'use client';

import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Phone, Mail, MessageSquare, Plus, History } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useBpoStore } from '@/features/bpo';
import { InteractionType, InteractionLog } from '@/features/bpo/types/bpo.types';

const INTERACTION_ICONS: Record<InteractionType, React.ReactNode> = {
  [InteractionType.CALL]: <Phone className="h-4 w-4" />,
  [InteractionType.EMAIL]: <Mail className="h-4 w-4" />,
  [InteractionType.MESSAGE]: <MessageSquare className="h-4 w-4" />,
};

const INTERACTION_LABELS: Record<InteractionType, string> = {
  [InteractionType.CALL]: 'Call',
  [InteractionType.EMAIL]: 'Email',
  [InteractionType.MESSAGE]: 'Message',
};

const INTERACTION_COLORS: Record<InteractionType, { bg: string; text: string }> = {
  [InteractionType.CALL]: { bg: 'bg-green-500/10', text: 'text-green-600 dark:text-green-400' },
  [InteractionType.EMAIL]: { bg: 'bg-blue-500/10', text: 'text-blue-600 dark:text-blue-400' },
  [InteractionType.MESSAGE]: { bg: 'bg-purple-500/10', text: 'text-purple-600 dark:text-purple-400' },
};

interface InteractionLogManagerProps {
  ticketId: string;
  agentId?: string;
  className?: string;
}

export function InteractionLogManager({ ticketId, agentId = 'agent', className }: InteractionLogManagerProps) {
  const { activeTicket, addInteractionLog } = useBpoStore();
  const [isAddingLog, setIsAddingLog] = useState(false);
  const [selectedType, setSelectedType] = useState<InteractionType>(InteractionType.CALL);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const logs = activeTicket?.interactionLogs || [];
  const sortedLogs = [...logs].sort((a, b) => 
    new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  const handleSubmit = async () => {
    if (!notes.trim()) return;

    setIsSubmitting(true);
    addInteractionLog(ticketId, selectedType, notes.trim(), agentId);
    
    setNotes('');
    setIsAddingLog(false);
    setIsSubmitting(false);
  };

  const handleCancel = () => {
    setNotes('');
    setIsAddingLog(false);
    setSelectedType(InteractionType.CALL);
  };

  return (
    <div className={cn('rounded-lg border border-border bg-card', className)}>
      <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <History className="h-4 w-4 text-brand-accent" />
          Interaction Log
          {logs.length > 0 && (
            <span className="ml-1 rounded-full bg-brand-accent/10 px-2 py-0.5 text-xs font-medium text-brand-accent">
              {logs.length}
            </span>
          )}
        </h3>
        {!isAddingLog && (
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => setIsAddingLog(true)}
            className="h-7 gap-1.5 text-brand-accent hover:text-brand-accent hover:bg-brand-accent/10"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </Button>
        )}
      </div>

      <div className="p-4">
        {logs.length === 0 && !isAddingLog ? (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted mb-3">
              <History className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground mb-3">No interactions logged yet</p>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setIsAddingLog(true)}
              className="gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              Log First Interaction
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Log List */}
            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
              {sortedLogs.map((log) => (
                <LogEntry key={log.id} log={log} />
              ))}
            </div>

            {/* Add Log Form */}
            {isAddingLog && (
              <div className="mt-4 rounded-lg border border-border bg-muted/30 p-4 space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Type</label>
                  <Select 
                    value={selectedType} 
                    onValueChange={(value) => setSelectedType(value as InteractionType)}
                  >
                    <SelectTrigger className="h-8 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={InteractionType.CALL}>
                        <div className="flex items-center gap-2">
                          <Phone className="h-4 w-4 text-green-600" />
                          Call
                        </div>
                      </SelectItem>
                      <SelectItem value={InteractionType.EMAIL}>
                        <div className="flex items-center gap-2">
                          <Mail className="h-4 w-4 text-blue-600" />
                          Email
                        </div>
                      </SelectItem>
                      <SelectItem value={InteractionType.MESSAGE}>
                        <div className="flex items-center gap-2">
                          <MessageSquare className="h-4 w-4 text-purple-600" />
                          Message
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Notes</label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Describe the interaction..."
                    rows={3}
                    className="resize-none text-sm"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={handleCancel}
                    className="h-8"
                  >
                    Cancel
                  </Button>
                  <Button 
                    size="sm" 
                    onClick={handleSubmit}
                    disabled={!notes.trim() || isSubmitting}
                    className="h-8 bg-brand-accent hover:bg-brand-accent/90"
                  >
                    {isSubmitting ? 'Saving...' : 'Save Log'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function LogEntry({ log }: { log: InteractionLog }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const colors = INTERACTION_COLORS[log.type];
  const isLongNote = log.notes.length > 100;
  const displayNote = isLongNote && !isExpanded 
    ? log.notes.substring(0, 100) + '...' 
    : log.notes;

  return (
    <div className="rounded-lg border border-border bg-background p-3 group">
      <div className="flex items-start gap-3">
        <div className={cn('flex h-8 w-8 items-center justify-center rounded-lg', colors.bg, colors.text)}>
          {INTERACTION_ICONS[log.type]}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className={cn('text-sm font-medium', colors.text)}>
                {INTERACTION_LABELS[log.type]}
              </span>
              <span className="text-xs text-muted-foreground">
                {formatDistanceToNow(new Date(log.timestamp), { addSuffix: true })}
              </span>
            </div>
          </div>
          <p className="mt-1 text-sm text-foreground whitespace-pre-wrap">
            {displayNote}
          </p>
          {isLongNote && (
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="mt-1 text-xs text-brand-accent hover:underline"
            >
              {isExpanded ? 'Show less' : 'Show more'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
