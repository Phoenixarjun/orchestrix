'use client';

import React, { useMemo } from 'react';
import { AgGridReact } from 'ag-grid-react';
import { ColDef, ICellRendererParams } from 'ag-grid-community';
import { Button } from '@/components/ui/Button';
import { ArrowRight } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { TicketBadge } from '@/features/bpo/components/TicketBadge';
import { TicketStatus, TicketResponse, TicketCategory } from '@/features/bpo/types/bpo.types';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-quartz.css';

function StatusBadgeRenderer(params: ICellRendererParams) {
  const value = params.value as TicketStatus;
  if (!value) return null;
  return <TicketBadge status={value} size="sm" />;
}

function CategoryBadgeRenderer(params: ICellRendererParams) {
  const value = params.value as TicketCategory;
  if (!value) return null;
  return <TicketBadge category={value} size="sm" />;
}

interface ActionRendererParams extends ICellRendererParams {
  onResume: (ticket: TicketResponse) => void;
}

function ActionCellRenderer(params: ActionRendererParams) {
  const data = params.data as TicketResponse;
  const onResume = params.onResume;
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

interface HistoryGridClientProps {
  rowData: TicketResponse[];
  onResume: (ticket: TicketResponse) => void;
}

export default function HistoryGridClient({ rowData, onResume }: HistoryGridClientProps) {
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
  }), []);

  return (
    <div className="ag-theme-quartz rounded-lg border border-border overflow-hidden" style={{ height: '500px', width: '100%' }}>
      <AgGridReact<TicketResponse>
        rowData={rowData}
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
