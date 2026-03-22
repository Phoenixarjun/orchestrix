import { create } from 'zustand';
import { adminApi } from '../api/admin.api';
import { AdminUserResponse } from '../api/admin.types';

interface AdminState {
  users: AdminUserResponse[];
  totalElements: number;
  totalPages: number;
  currentPage: number;
  isLoading: boolean;
  error: string | null;

  fetchUsers: (role: string, search: string, page: number, size?: number) => Promise<void>;
  changeUserRole: (id: string, newRole: string) => Promise<void>;
  toggleUserStatus: (id: string, isActive: boolean) => Promise<void>;
}

export const useAdminStore = create<AdminState>((set, get) => ({
  users: [],
  totalElements: 0,
  totalPages: 0,
  currentPage: 0,
  isLoading: false,
  error: null,

  fetchUsers: async (role, search, page, size = 20) => {
    set({ isLoading: true, error: null });
    try {
      const response = await adminApi.getUsers(role, search, page, size);
      set({
        users: response.content,
        totalElements: response.totalElements,
        totalPages: response.totalPages,
        currentPage: response.pageNumber,
        isLoading: false,
      });
    } catch (err: any) {
      set({ error: err.message || 'Failed to fetch users', isLoading: false });
    }
  },

  changeUserRole: async (id, newRole) => {
    const previousUsers = get().users;
    
    // Optimistic UI update
    set({
      users: previousUsers.map((user) =>
        user.id === id ? { ...user, role: newRole } : user
      ),
    });

    try {
      await adminApi.updateUserRole(id, { role: newRole });
    } catch (err: any) {
      // Revert optimistic update on failure
      set({ users: previousUsers, error: err.message || 'Failed to update role' });
    }
  },

  toggleUserStatus: async (id, isActive) => {
    const previousUsers = get().users;
    
    // Optimistic UI update
    set({
      users: previousUsers.map((user) =>
        user.id === id ? { ...user, isActive } : user
      ),
    });

    try {
      await adminApi.updateUserStatus(id, { isActive });
    } catch (err: any) {
      // Revert optimistic update on failure
      set({ users: previousUsers, error: err.message || 'Failed to update status' });
    }
  },
}));
