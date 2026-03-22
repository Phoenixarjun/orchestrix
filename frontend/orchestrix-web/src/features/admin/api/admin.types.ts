export interface AdminUserResponse {
  id: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
}

export interface UpdateRoleRequest {
  role: string;
}

export interface UpdateStatusRequest {
  isActive: boolean;
}
