import { AdminProductsView } from '@/features/admin/components/AdminProductsView';

export const metadata = {
  title: 'Admin Dashboard - Products | Orchestrix',
  description: 'Manage your product catalog.',
};

export default function AdminProductsPage() {
  return <AdminProductsView />;
}