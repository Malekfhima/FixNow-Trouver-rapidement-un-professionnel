export type Role = 'client' | 'pro' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  city?: string | null;
  role: Role;
  isActive?: boolean;
  createdAt?: string;
}

export interface UserSummary {
  id: string;
  name: string;
  avatarUrl?: string | null;
  role: Role;
  city?: string | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
  color: string;
  bgColor: string;
}

export interface Professional {
  id: string;
  userId: string | null;
  name: string;
  avatarUrl?: string | null;
  email?: string | null;
  phone?: string | null;
  city: string;
  address: string;
  bio: string;
  hourlyRate: number;
  categories: Category[];
  gallery: string[];
  availability: string[];
  experienceYears: number;
  status: 'pending' | 'approved' | 'rejected';
  ratingAvg: number;
  ratingCount: number;
  reviewCount: number;
  location?: { lat: number; lng: number } | null;
  distanceKm?: number | null;
  createdAt?: string;
}

export type RequestStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'quoted'
  | 'inProgress'
  | 'completed'
  | 'cancelled';

export interface StatusHistoryEntry {
  status: RequestStatus;
  at: string;
  by?: string | null;
}

export interface ServiceRequest {
  id: string;
  client: UserSummary | null;
  professional: UserSummary | null;
  category: Category | null;
  description: string;
  photos: string[];
  address: string;
  scheduledDate?: string | null;
  budget?: number | null;
  quotePrice?: number | null;
  quoteNote?: string | null;
  status: RequestStatus;
  statusHistory: StatusHistoryEntry[];
  reviewed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Chat {
  id: string;
  client: UserSummary | null;
  professional: UserSummary | null;
  lastMessage: string;
  lastMessageAt?: string | null;
  unread: Record<string, number>;
  createdAt: string;
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  sender?: UserSummary | null;
  text: string;
  imageUrl?: string | null;
  createdAt: string;
}

export interface Review {
  id: string;
  requestId: string;
  client: UserSummary | null;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  relatedId?: string | null;
  read: boolean;
  createdAt: string;
}

export interface Report {
  id: string;
  reporter: UserSummary | null;
  targetType: string;
  targetId: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
}

export interface AdminStats {
  users: number;
  approvedProfessionals: number;
  pendingProfessionals: number;
  requests: number;
  reviews: number;
  openReports: number;
  requestsByStatus: Record<string, number>;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
}
