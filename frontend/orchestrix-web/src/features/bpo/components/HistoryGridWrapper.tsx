'use client';

import React, { useMemo, useState, useEffect, useRef } from 'react';
import { AgGridReact } from 'ag-grid-react';
import { ColDef, ICellRendererParams } from 'ag-grid-community';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/Button';
import { ArrowRight } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { TicketBadge } from '@/features/bpo/components/TicketBadge';
import { TicketStatus, TicketResponse, TicketCategory } from '@/features/bpo/types/bpo.types';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-quartz.css';

function StatusBadgeRenderer(props: ICellRendererParams) {
  const value = props.value as TicketStatus;
  if (!value) return null;
  return <TicketBadge status={value} size="sm" />;
}

function CategoryBadgeRenderer(props: ICellRendererParams) {
  const value = props.value as TicketCategory;
  if (!value) return null;
  return <TicketBadge category={value} size="sm" />;
}

interface ActionRendererParams extends ICellRendererParams {
  onResume: (ticket: TicketResponse) => void;
}

function ActionCellRenderer(props: ActionRendererParams) {
  const data = props.data as TicketResponse;
  const onResume = props.onResume;
  if (!data || !onResume) return null;

  if (data.status === TicketStatus.ASSIGNED) {
    return (
      <Button
        variant="ghost"
        size="sm"
        onClick={() => onResume(data)}
        className="gap-1.5 h-7 text-brand-accent hover:text-brand-accent hover:bg-brand-accent/10"
      >
        Resume
        <ArrowRight className="h-3.5 w-3.5" />
      </Button>
    );
  }

  return null;
}

interface HistoryGridWrapperProps {
  rowData: TicketResponse[];
  onResume: (ticket: TicketResponse) => void;
}

export default function HistoryGridWrapper({ rowData, onResume }: HistoryGridWrapperProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isMounted, setIsMounted] = useState(false);
  const { resolvedTheme } = useTheme();
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setIsDark(resolvedTheme === 'dark');
  }, [resolvedTheme]);

  // Guard: only let AG Grid initialise AFTER the container div is truly
  // attached to the DOM. This prevents the ResizeObserver crash that occurs
  // during Turbopack's reappearLayoutEffects re-mount cycle, where AG Grid
  // tries to observe an element before it exists.
  useEffect(() => {
    if (containerRef.current) {
      setIsMounted(true);
    }
    return () => setIsMounted(false);
  }, []);

  const columnDefs = useMemo<ColDef<TicketResponse>[]>(() => [
    {
      field: 'id',
      headerName: 'Ticket ID',
      width: 140,
      valueFormatter: (params) => String(params.value || '').substring(0, 8).toUpperCase(),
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
      valueFormatter: (params) => String(params.value || '').substring(0, 8) + '...',
      cellClass: 'font-mono text-sm text-muted-foreground',
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 130,
      cellRenderer: StatusBadgeRenderer,
    },
    {
      field: 'agentId',
      headerName: 'Agent ID',
      width: 140,
      valueFormatter: (params) => {
        if (!params.value) return 'Unassigned';
        return String(params.value).substring(0, 8) + '...';
      },
      cellClass: 'font-mono text-xs text-muted-foreground',
    },
    {
      field: 'updatedAt',
      headerName: 'Updated',
      width: 160,
      valueFormatter: (params) =>
        formatDistanceToNow(new Date(params.value || params.data?.createdAt || Date.now()), { addSuffix: true }),
      cellClass: 'text-sm text-muted-foreground',
    },
    {
      headerName: 'Actions',
      width: 120,
      cellRenderer: ActionCellRenderer,
      cellRendererParams: { onResume },
      sortable: false,
      filter: false,
    },
  ], [onResume]);

  const defaultColDef = useMemo<ColDef>(() => ({
    sortable: true,
    resizable: true,
    flex: 1,
    minWidth: 100,
  }), []);

  return (
    <div className="rounded-xl border border-border overflow-hidden shadow-sm">
      <div
        ref={containerRef}
        className={isDark ? "ag-theme-quartz-dark w-full" : "ag-theme-quartz w-full"}
      >
        {isMounted && (
          <AgGridReact<TicketResponse>
            rowData={rowData}
            columnDefs={columnDefs}
            defaultColDef={defaultColDef}
            domLayout="autoHeight"
            pagination={true}
            paginationPageSize={10}
            paginationPageSizeSelector={[10, 25, 50]}
            animateRows={true}
            suppressCellFocus={true}
            headerHeight={40}
            rowHeight={48}
          />
        )}
      </div>
    </div>
  );
}
