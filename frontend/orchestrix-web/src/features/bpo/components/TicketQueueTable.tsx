'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Inbox } from 'lucide-react';
import { ColDef } from 'ag-grid-community';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/Button';
import { TicketResponse, TicketCategory } from '../types/bpo.types';
import { TicketBadge } from './TicketBadge';
import { QueueTableSkeleton } from './Skeletons';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-quartz.css';

interface TicketQueueTableProps {
  tickets: TicketResponse[];
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
}

function CategoryBadgeRenderer({ value }: { value: TicketCategory }) {
  return <TicketBadge category={value} size="sm" />;
}

export function TicketQueueTable({
  tickets,
  isLoading,
  error,
  onRefresh,
}: TicketQueueTableProps) {
  const { resolvedTheme } = useTheme();
  const [isDark, setIsDark] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const [AgGridReact, setAgGridReact] = useState<React.ComponentType<{
    rowData: TicketResponse[];
    columnDefs: ColDef<TicketResponse>[];
    defaultColDef: ColDef;
    domLayout?: 'normal' | 'autoHeight' | 'print';
    animateRows: boolean;
    suppressCellFocus: boolean;
    headerHeight: number;
    rowHeight: number;
  }> | null>(null);

  useEffect(() => {
    setIsDark(resolvedTheme === 'dark');
  }, [resolvedTheme]);

  useEffect(() => {
    setIsClient(true);
    import('ag-grid-react').then((mod) => {
      setAgGridReact(() => mod.AgGridReact as unknown as React.ComponentType<{
        rowData: TicketResponse[];
        columnDefs: ColDef<TicketResponse>[];
        defaultColDef: ColDef;
        domLayout?: 'normal' | 'autoHeight' | 'print';
        animateRows: boolean;
        suppressCellFocus: boolean;
        headerHeight: number;
        rowHeight: number;
      }>);
    });
  }, []);

  // ─── All hooks MUST be called before any early returns (Rules of Hooks) ───────
  const columnDefs = useMemo<ColDef<TicketResponse>[]>(() => [
    {
      field: 'id',
      headerName: 'Ticket ID',
      width: 140,
      valueFormatter: (params) => params.value?.substring(0, 8).toUpperCase() || '',
      cellClass: 'font-mono text-sm font-medium',
    },
    {
      field: 'category',
      headerName: 'Category',
      width: 160,
      cellRenderer: CategoryBadgeRenderer,
    },
    {
      field: 'customerId',
      headerName: 'Customer ID',
      width: 140,
      valueFormatter: (params) => params.value?.substring(0, 8) + '...' || '',
      cellClass: 'font-mono text-sm text-muted-foreground',
    },
    {
      field: 'orderId',
      headerName: 'Order ID',
      width: 140,
      valueFormatter: (params) => {
        if (!params.value) return 'N/A';
        return params.value.substring(0, 8) + '...';
      },
      cellClass: 'font-mono text-sm text-muted-foreground',
    },
    {
      field: 'createdAt',
      headerName: 'Created',
      width: 160,
      valueFormatter: (params) => {
        if (!params.value) return '';
        try {
          return formatDistanceToNow(new Date(params.value), { addSuffix: true });
        } catch (e) {
          return String(params.value);
        }
      },
      cellClass: 'text-sm text-muted-foreground',
    },
  ], []);

  const defaultColDef = useMemo<ColDef>(() => ({
    sortable: true,
    resizable: true,
    flex: 1,
    minWidth: 100,
  }), []);

  // ─── Early returns go here — AFTER all hooks have been called ─────────────────
  if (isLoading || !isClient || !AgGridReact) {
    return <QueueTableSkeleton />;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-destructive/20 bg-destructive/5 p-8">
        <p className="text-sm text-destructive">{error}</p>
        <Button variant="outline" size="sm" onClick={onRefresh} className="mt-4">
          Try Again
        </Button>
      </div>
    );
  }

  if (tickets.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border p-12 text-center text-card">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          <Inbox className="h-8 w-8 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-semibold text-foreground">Queue is Empty</h3>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          All tickets have been handled. New tickets will appear here automatically.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border overflow-hidden shadow-sm">
      <div className={isDark ? "ag-theme-quartz-dark w-full" : "ag-theme-quartz w-full"}>
        <AgGridReact
          rowData={tickets}
          columnDefs={columnDefs}
          defaultColDef={defaultColDef}
          domLayout="autoHeight"
          animateRows={true}
          suppressCellFocus={true}
          headerHeight={40}
          rowHeight={48}
        />
      </div>
    </div>
  );
}
