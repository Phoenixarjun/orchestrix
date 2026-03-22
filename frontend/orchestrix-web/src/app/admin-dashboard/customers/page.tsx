import React from 'react';
import { UserManagementGrid } from '../../../features/admin/components/UserManagementGrid';

export default function CustomersPage() {
  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Customer Management</h1>
        <p className="text-muted-foreground">Manage all customer accounts</p>
      </div>
      <UserManagementGrid role="ROLE_CUSTOMER" />
    </div>
  );
}
