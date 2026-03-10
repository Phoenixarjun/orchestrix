import { AdminProductsView } from '@/features/admin/components/AdminProductsView';

export const metadata = {
  title: 'Admin - Products | Orchestrix',
  description: 'Manage your product catalog.',
};

export default function AdminPage() {
  return <AdminProductsView />;
}
