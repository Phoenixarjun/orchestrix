'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Inbox } from 'lucide-react';
import { ColDef } from 'ag-grid-community';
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
  const [isClient, setIsClient] = useState(false);
  const [AgGridReact, setAgGridReact] = useState<React.ComponentType<{
    rowData: TicketResponse[];
    columnDefs: ColDef<TicketResponse>[];
    defaultColDef: ColDef;
    pagination: boolean;
    paginationPageSize: number;
    paginationPageSizeSelector: number[];
    animateRows: boolean;
    suppressCellFocus: boolean;
    headerHeight: number;
    rowHeight: number;
  }> | null>(null);

  useEffect(() => {
    setIsClient(true);
    import('ag-grid-react').then((mod) => {
      setAgGridReact(() => mod.AgGridReact as unknown as React.ComponentType<{
        rowData: TicketResponse[];
        columnDefs: ColDef<TicketResponse>[];
        defaultColDef: ColDef;
        pagination: boolean;
        paginationPageSize: number;
        paginationPageSizeSelector: number[];
        animateRows: boolean;
        suppressCellFocus: boolean;
        headerHeight: number;
        rowHeight: number;
      }>);
    });
  }, []);

  if (isLoading || !isClient) {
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
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border p-12 text-center">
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
      valueFormatter: (params) =>
        formatDistanceToNow(new Date(params.value || Date.now()), { addSuffix: true }),
      cellClass: 'text-sm text-muted-foreground',
    },
  ], []);

  const defaultColDef = useMemo<ColDef>(() => ({
    sortable: true,
    resizable: true,
  }), []);

  if (!AgGridReact) {
    return <QueueTableSkeleton />;
  }

  return (
    <div className="ag-theme-quartz rounded-lg border border-border overflow-hidden" style={{ height: '400px', width: '100%' }}>
      <AgGridReact
        rowData={tickets}
        columnDefs={columnDefs}
        defaultColDef={defaultColDef}
        pagination={true}
        paginationPageSize={10}
        paginationPageSizeSelector={[10, 25, 50]}
        animateRows={true}
        suppressCellFocus={true}
        headerHeight={44}
        rowHeight={52}
      />
    </div>
  );
}
