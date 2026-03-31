export interface EngagementStats {
  product_id: string;
  total_likes: number;
  is_liked_by_user?: boolean;
}

export interface UserProfile {
  auth_id: string;
  name: string;
  email: string;
  profile_image_url: string;
}

export interface Comment {
  id: string;
  product_id: string;
  user_id: string;
  content: string;
  parent_id?: string | null;
  root_id?: string | null;
  reply_count: number;
  upvote_count: number;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
  /** Enriched by the Go service via User Service orchestration */
  user?: UserProfile;
}

export interface CursorPagination {
  limit: number;
  cursor?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  error?: string;
}
