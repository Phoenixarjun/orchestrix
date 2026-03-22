'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useAdminStore } from '../store/adminStore';
import { useDebounce } from '@/hooks/useDebounce';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

const UserManagementGridClient = dynamic(
  () => import('./UserManagementGridClient'),
  { ssr: false, loading: () => <div className="h-[500px] w-full animate-pulse bg-muted rounded-lg border border-border" /> }
);

interface UserManagementGridProps {
  role: string;
}

export function UserManagementGrid({ role }: UserManagementGridProps) {
  const { users, totalElements, totalPages, currentPage, isLoading, fetchUsers, changeUserRole, toggleUserStatus } = useAdminStore();
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 500);

  useEffect(() => {
    fetchUsers(role, debouncedSearch, currentPage, 20);
  }, [role, debouncedSearch, currentPage, fetchUsers]);

  const handleNextPage = () => {
    if (currentPage < totalPages - 1) {
      fetchUsers(role, debouncedSearch, currentPage + 1, 20);
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 0) {
      fetchUsers(role, debouncedSearch, currentPage - 1, 20);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by email..."
            className="pl-9 bg-card"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
            }}
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Total Users:</span>
          <span className="inline-flex items-center rounded-full bg-brand-accent/10 px-2.5 py-0.5 text-xs font-semibold text-brand-accent">
            {totalElements}
          </span>
        </div>
      </div>

      {/* Grid wrapper */}
      <UserManagementGridClient 
        rowData={users} 
        isLoading={isLoading} 
        changeUserRole={changeUserRole} 
        toggleUserStatus={toggleUserStatus} 
      />

      {/* External Pagination Controls */}
      <div className="flex items-center justify-between px-2">
        <p className="text-sm text-muted-foreground">
          Showing page {totalPages > 0 ? currentPage + 1 : 0} of {totalPages}
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrevPage}
            disabled={currentPage === 0 || isLoading}
          >
            <ChevronLeft className="mr-2 h-4 w-4" />
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleNextPage}
            disabled={currentPage >= totalPages - 1 || isLoading}
          >
            Next
            <ChevronRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
