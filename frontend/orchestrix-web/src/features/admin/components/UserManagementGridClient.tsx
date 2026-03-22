'use client';

import React, { useMemo, useState, useEffect, useRef } from 'react';
import { AgGridReact } from 'ag-grid-react';
import { ColDef, ICellRendererParams } from 'ag-grid-community';
import { useTheme } from 'next-themes';
import { AdminUserResponse } from '../api/admin.types';
import { formatDistanceToNow } from 'date-fns';
import { UserCog, UserCheck, UserX } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-quartz.css';

interface ActionCellRendererParams extends ICellRendererParams {
  changeUserRole: (id: string, newRole: string) => void;
  toggleUserStatus: (id: string, isActive: boolean) => void;
}

function ActionCellRenderer(params: ActionCellRendererParams) {
  const data = params.data as AdminUserResponse;
  const { changeUserRole, toggleUserStatus } = params;
  if (!data || !changeUserRole || !toggleUserStatus) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
          <UserCog className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem 
          onClick={() => changeUserRole(data.id, data.role === 'ROLE_CUSTOMER' ? 'ROLE_BPO' : 'ROLE_CUSTOMER')}
          className="cursor-pointer"
        >
          Switch to {data.role === 'ROLE_CUSTOMER' ? 'BPO Agent' : 'Customer'}
        </DropdownMenuItem>
        <DropdownMenuItem 
          onClick={() => toggleUserStatus(data.id, !data.isActive)}
          className={cn("cursor-pointer", data.isActive ? "text-red-500 hover:text-red-600 focus:text-red-600" : "text-green-500 hover:text-green-600 focus:text-green-600")}
        >
          {data.isActive ? (
            <><UserX className="mr-2 h-4 w-4" /> Deactivate User</>
          ) : (
            <><UserCheck className="mr-2 h-4 w-4" /> Activate User</>
          )}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface UserManagementGridClientProps {
  rowData: AdminUserResponse[];
  isLoading: boolean;
  changeUserRole: (id: string, newRole: string) => void;
  toggleUserStatus: (id: string, isActive: boolean) => void;
}

export default function UserManagementGridClient({ rowData, isLoading, changeUserRole, toggleUserStatus }: UserManagementGridClientProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isMounted, setIsMounted] = useState(false);
  const { resolvedTheme } = useTheme();
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setIsDark(resolvedTheme === 'dark');
  }, [resolvedTheme]);

  useEffect(() => {
    if (containerRef.current) {
      setIsMounted(true);
    }
    return () => setIsMounted(false);
  }, []);

  const columnDefs = useMemo<ColDef<AdminUserResponse>[]>(() => [
    {
      field: 'id',
      headerName: 'User ID',
      width: 140,
      valueFormatter: (params) => String(params.value || '').substring(0, 8).toUpperCase(),
      cellClass: 'font-mono text-sm text-muted-foreground',
    },
    {
      field: 'email',
      headerName: 'Email Address',
      flex: 1,
      minWidth: 200,
      cellClass: 'font-medium',
    },
    {
      field: 'role',
      headerName: 'Role',
      width: 150,
      cellRenderer: (params: ICellRendererParams) => {
        const val = params.value as string;
        const colorClass = val === 'ROLE_ADMIN' ? 'bg-purple-500/10 text-purple-500 border-purple-500/20' : 
                           val === 'ROLE_BPO' ? 'bg-blue-500/10 text-blue-500 border-blue-500/20' : 
                           'bg-slate-500/10 text-slate-500 border-slate-500/20';
        return (
          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${colorClass}`}>
            {val ? val.replace('ROLE_', '') : ''}
          </span>
        );
      }
    },
    {
      field: 'isActive',
      headerName: 'Status',
      width: 120,
      cellRenderer: (params: ICellRendererParams) => {
        const active = params.value as boolean;
        const colorClass = active ? 'bg-green-500/10 text-green-500 border-green-500/20' : 'bg-red-500/10 text-red-500 border-red-500/20';
        return (
          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${colorClass}`}>
            {active ? 'Active' : 'Banned'}
          </span>
        );
      }
    },
    {
      field: 'createdAt',
      headerName: 'Joined Date',
      width: 150,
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
    {
      headerName: 'Actions',
      width: 100,
      cellRenderer: ActionCellRenderer,
      cellRendererParams: { changeUserRole, toggleUserStatus },
      sortable: false,
      filter: false,
    },
  ], [changeUserRole, toggleUserStatus]);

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
          <AgGridReact<AdminUserResponse>
            rowData={rowData}
            columnDefs={columnDefs}
            defaultColDef={defaultColDef}
            domLayout="autoHeight"
            animateRows={true}
            suppressCellFocus={true}
            headerHeight={40}
            rowHeight={48}
            overlayLoadingTemplate={isLoading ? '<span class="ag-overlay-loading-center">Fetching users...</span>' : undefined}
            overlayNoRowsTemplate={!isLoading ? '<span class="ag-overlay-no-rows-center">No users found</span>' : undefined}
          />
        )}
      </div>
    </div>
  );
}
