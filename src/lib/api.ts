import type {
  AdminOverviewDTO,
  BookDTO,
  GenreDTO,
  LiveLoansResponse,
  LoanRecordDTO,
  PublicUser,
} from '../types/library';

const TOKEN_KEY = 'pustakashelf_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage restrictions
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; isFormData?: boolean } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getStoredToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let body: BodyInit | undefined;
  if (options.isFormData && options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  const res = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    credentials: 'include',
    body,
  });

  let payload: Record<string, unknown> = {};
  try {
    payload = (await res.json()) as Record<string, unknown>;
  } catch {
    // non-json response
  }

  if (!res.ok) {
    const message =
      typeof payload.error === 'string'
        ? payload.error
        : `Permintaan gagal (${res.status})`;
    throw new ApiError(message, res.status);
  }

  return payload as T;
}

export const api = {
  getGenres: () => request<{ genres: GenreDTO[] }>('/api/genres'),
  getBooks: (params?: {
    genre?: string;
    q?: string;
    availableOnly?: boolean;
    featured?: boolean;
  }) => {
    const search = new URLSearchParams();
    if (params?.genre) search.set('genre', params.genre);
    if (params?.q) search.set('q', params.q);
    if (params?.availableOnly) search.set('availableOnly', 'true');
    if (params?.featured) search.set('featured', 'true');
    const qs = search.toString();
    return request<{ books: BookDTO[] }>(`/api/books${qs ? `?${qs}` : ''}`);
  },
  getBook: (id: string) => request<{ book: BookDTO }>(`/api/books/${id}`),
  getLiveLoans: () => request<LiveLoansResponse>('/api/loans/live'),
  getMyLoans: () => request<{ today: string; loans: LoanRecordDTO[] }>('/api/loans/mine'),
  createLoan: (input: { bookId: string; borrowDate: string; dueDate: string }) =>
    request<{ loan: LoanRecordDTO & { bookTitle?: string } }>('/api/loans', {
      method: 'POST',
      body: input,
    }),
  cancelLoan: (id: string) =>
    request<{ loan: LoanRecordDTO }>(`/api/loans/${id}/cancel`, {
      method: 'PATCH',
    }),

  me: () => request<{ user: PublicUser }>('/api/auth/me'),
  session: () => request<{ user: PublicUser | null }>('/api/auth/session'),
  updateProfile: (input: { name?: string; phone?: string; nimNik?: string }) =>
    request<{ user: PublicUser }>('/api/auth/me', {
      method: 'PATCH',
      body: input,
    }),
  login: (input: { email: string; password: string }) =>
    request<{ token: string; user: PublicUser }>('/api/auth/login', {
      method: 'POST',
      body: input,
    }),
  register: (input: {
    name: string;
    email: string;
    password: string;
    nimNik: string;
    phone?: string;
  }) =>
    request<{ token: string; user: PublicUser }>('/api/auth/register', {
      method: 'POST',
      body: input,
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  adminOverview: () =>
    request<{ today: string; overview: AdminOverviewDTO }>('/api/admin/overview'),
  adminLoans: (params?: { q?: string; status?: string }) => {
    const search = new URLSearchParams();
    if (params?.q) search.set('q', params.q);
    if (params?.status) search.set('status', params.status);
    const qs = search.toString();
    return request<{ today: string; loans: LoanRecordDTO[] }>(
      `/api/admin/loans${qs ? `?${qs}` : ''}`
    );
  },
  adminUpdateLoan: (
    id: string,
    body: {
      action: 'approve' | 'reject' | 'return' | 'update';
      borrowDate?: string;
      dueDate?: string;
      adminNote?: string;
      rejectReason?: string;
    }
  ) =>
    request<{ loan: LoanRecordDTO }>(`/api/admin/loans/${id}`, {
      method: 'PATCH',
      body,
    }),
  adminDeleteLoan: (id: string) =>
    request<{ ok: boolean; id: string }>(`/api/admin/loans/${id}`, {
      method: 'DELETE',
    }),
  adminUsers: (params?: { q?: string; role?: string }) => {
    const search = new URLSearchParams();
    if (params?.q) search.set('q', params.q);
    if (params?.role) search.set('role', params.role);
    const qs = search.toString();
    return request<{
      users: Array<
        PublicUser & { openLoanCount: number; totalLoanCount: number }
      >;
    }>(`/api/admin/users${qs ? `?${qs}` : ''}`);
  },
  adminCreateUser: (body: {
    name: string;
    email: string;
    password: string;
    nimNik: string;
    phone?: string;
    role: 'member' | 'admin';
  }) =>
    request<{ user: PublicUser }>('/api/admin/users', {
      method: 'POST',
      body,
    }),
  adminUpdateUser: (id: string, body: Record<string, unknown>) =>
    request<{ user: PublicUser }>(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body,
    }),
  adminDeleteUser: (id: string) =>
    request<{ ok: boolean; id: string }>(`/api/admin/users/${id}`, {
      method: 'DELETE',
    }),
  adminCreateBook: (body: {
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
    isFeaturedShelf: boolean;
  }) =>
    request<{ book: BookDTO }>('/api/admin/books', {
      method: 'POST',
      body,
    }),
  adminUpdateBook: (id: string, body: Record<string, unknown>) =>
    request<{ book: BookDTO }>(`/api/admin/books/${id}`, {
      method: 'PATCH',
      body,
    }),
  adminDeleteBook: (id: string) =>
    request<{ ok: boolean; id: string }>(`/api/admin/books/${id}`, {
      method: 'DELETE',
    }),
  adminCreateGenre: (body: {
    name: string;
    slug?: string;
    subtitle: string;
    accentColor: string;
    order: number;
  }) =>
    request<{ genre: GenreDTO }>('/api/admin/genres', {
      method: 'POST',
      body,
    }),
  adminUpdateGenre: (id: string, body: Record<string, unknown>) =>
    request<{ genre: GenreDTO }>(`/api/admin/genres/${id}`, {
      method: 'PATCH',
      body,
    }),
  adminDeleteGenre: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/genres/${id}`, {
      method: 'DELETE',
    }),
  adminUploadCover: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<{ url: string }>('/api/admin/uploads', {
      method: 'POST',
      body: fd,
      isFormData: true,
    });
  },
};
