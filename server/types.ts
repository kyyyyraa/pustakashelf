export type Role = 'member' | 'admin';

export type StoredLoanStatus =
  | 'PENDING'
  | 'ACTIVE'
  | 'REJECTED'
  | 'RETURNED'
  | 'CANCELLED';

export type EffectiveLoanStatus = StoredLoanStatus | 'OVERDUE';

export interface Genre {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  accentColor: string;
  order: number;
  updatedAt: string;
}

export interface Book {
  id: string;
  genreId: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  nimNik: string;
  phone: string;
  role: Role;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  nimNik: string;
  phone: string;
  role: Role;
  createdAt: string;
}

export interface BorrowerSnapshot {
  name: string;
  nimNik: string;
  email: string;
}

export interface Loan {
  id: string;
  orderCode: string;
  bookId: string;
  userId: string;
  borrowerSnapshot: BorrowerSnapshot;
  requestedAt: string;
  borrowDate: string;
  dueDate: string;
  approvedAt: string | null;
  approvedBy: string | null;
  returnedAt: string | null;
  status: StoredLoanStatus;
  adminNote: string;
  rejectReason: string;
}

export interface DatabaseSchema {
  meta: {
    version: number;
    updatedAt: string;
  };
  genres: Genre[];
  books: Book[];
  users: User[];
  loans: Loan[];
}

export interface JwtPayload {
  sub: string;
  role: Role;
  email: string;
}
