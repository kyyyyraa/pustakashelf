export type Role = 'member' | 'admin';

export type StoredLoanStatus =
  | 'PENDING'
  | 'ACTIVE'
  | 'REJECTED'
  | 'RETURNED'
  | 'CANCELLED';

export type EffectiveLoanStatus = StoredLoanStatus | 'OVERDUE';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  nimNik: string;
  phone: string;
  role: Role;
  createdAt: string;
}

export interface GenrePreviewCover {
  id: string;
  title: string;
  coverUrl: string;
  spineColor: string;
}

export interface GenreDTO {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  accentColor: string;
  order: number;
  updatedAt: string;
  bookCount: number;
  availableTitles: number;
  previewCovers: GenrePreviewCover[];
}

export interface BookDTO {
  id: string;
  genreId: string;
  genreName: string;
  genreSlug: string;
  title: string;
  author: string;
  isbn: string;
  publisher: string;
  publishedYear: number;
  pages: number;
  language: string;
  synopsis: string;
  coverUrl: string;
  spineColor: string;
  backColor: string;
  totalCopies: number;
  availableCopies: number;
  isFeaturedShelf: boolean;
  borrowedCount: number;
  pendingCount: number;
  nearestDueDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LiveLoanItem {
  id: string;
  orderCodeSuffix: string;
  bookId: string;
  title: string;
  author: string;
  genreId: string;
  genreName: string;
  genreSlug: string;
  coverUrl: string;
  spineColor: string;
  backColor: string;
  borrowerMasked: string;
  borrowDate: string;
  dueDate: string;
  effectiveStatus: EffectiveLoanStatus;
  daysRemaining: number;
  overdueDays: number;
  isOverdue: boolean;
  dueLabel: string;
}

export interface LiveLoansResponse {
  today: string;
  updatedAt: string;
  summary: {
    totalActive: number;
    overdueCount: number;
    dueTodayCount: number;
  };
  items: LiveLoanItem[];
}

export interface LoanRecordDTO {
  id: string;
  orderCode: string;
  bookId: string;
  userId: string;
  borrowerSnapshot: {
    name: string;
    nimNik: string;
    email: string;
  };
  requestedAt: string;
  borrowDate: string;
  dueDate: string;
  approvedAt: string | null;
  approvedBy: string | null;
  returnedAt: string | null;
  status: StoredLoanStatus;
  effectiveStatus: EffectiveLoanStatus;
  daysRemaining: number;
  overdueDays: number;
  isOverdue: boolean;
  dueLabel: string;
  adminNote: string;
  rejectReason: string;
  book: {
    id: string;
    title: string;
    author: string;
    coverUrl: string;
    spineColor?: string;
    genreName: string;
    genreSlug?: string;
    availableCopies?: number;
    totalCopies?: number;
  } | null;
}

export interface AdminOverviewDTO {
  totalGenres: number;
  totalTitles: number;
  totalCopies: number;
  availableCopies: number;
  pendingCount: number;
  activeCount: number;
  overdueCount: number;
  memberCount: number;
}
