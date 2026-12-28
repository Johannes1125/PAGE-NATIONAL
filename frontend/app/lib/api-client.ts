import type { ChapterFull, ChapterStatsData, mapApiChapterToChapter } from '../admin-dashboard/chapters/types';
import type { NationalOfficer } from '../admin-dashboard/national-officers/types';
import type { PublicPost } from './public-post';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

export interface PaginationMeta {
  page: number;
  limit: number;
  totalPages: number;
  totalItems: number;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  message?: string;
  meta: PaginationMeta;
}

export interface UserPayload {
  id?: string | number;
  name?: string;
  email: string;
  role: 'admin' | 'organization' | 'member' | string;
  [key: string]: unknown;
}

export interface AuthResponse {
  success?: boolean;
  message?: string;
  token: string;
  user: UserPayload;
}

type ApiResult = { success: boolean; message?: string };
type DataResult<T> = ApiResult & { data: T };

type AboutSection = {
  id: string;
  section_key: string;
  title: string;
  content: string;
  status: 'draft' | 'published' | 'archived';
  created_at: string;
  updated_at: string;
  published_at?: string;
};

type AboutDocument = {
  id: string;
  file_name: string;
  file_url: string;
  file_type: string;
  status?: string;
  created_at: string;
};

type AboutOfficer = {
  id: string;
  name: string;
  position: string;
  chapter?: string;
  photo_url?: string;
  term_start?: string;
  term_end?: string;
  status: 'active' | 'inactive' | 'archived';
  sort_order: number;
};

type GovernanceDocument = {
  id: string;
  title: string;
  general_description: string;
  file_name?: string;
  file_url?: string;
  file_size?: number;
  uploaded_by?: string;
  updated_at: string;
  created_at: string;
};

type CBLArticle = {
  id: string;
  article_number: string;
  article_name: string;
  article_description: string;
  sort_order: number;
  updated_at: string;
};

type ArticleSubmission = {
  id: string | number;
  title: string;
  author: string;
  abstract: string;
  keywords: string[] | null;
  file_name: string;
  status: string;
  created_at: string;
};

type Activity = {
  id: string;
  action: string;
  timestamp: string;
};

type AdminActivity = Activity & {
  userName: string;
  role: string;
  rawDate?: string | null;
};

type ReadResponses = {
  '/admin/metrics': ApiResult & { recentActivities: AdminActivity[] };
  '/org/metrics': ApiResult & {
    metrics: { pendingPosts: number; approvedPosts: number; rejectedPosts: number };
    recentActivities: Activity[];
    activeReviewsList: { id: string; title: string; reviewer: string; dueDate: string; status: string }[];
    membershipRequests: { id: string; name: string; role: string; submittedAt: string }[];
    organizationDataLogs: { id: string; entry: string; source: string; time: string }[];
  };
  '/posts': ApiResult & { posts: (PublicPost & { status: string })[] };
  '/articles': ApiResult & { submissions: ArticleSubmission[] };
  '/national-officers': DataResult<NationalOfficer[]>;
  '/about-page/sections': DataResult<AboutSection[]>;
  '/about-page/cbl/governance': DataResult<GovernanceDocument>;
  '/chapters/stats': DataResult<ChapterStatsData>;
} & {
  [Path in `/about-page/documents/${string}`]: DataResult<AboutDocument[]>;
} & {
  [Path in `${'' | '/public'}/about-page/sections/${string}`]: DataResult<AboutSection>;
} & {
  [Path in '/chapters' | `/chapters?${string}`]: DataResult<Parameters<typeof mapApiChapterToChapter>[0][]> & {
    meta: { total: number; totalPages: number };
  };
} & {
  [Path in `/chapters/${string}`]: DataResult<ChapterFull>;
};

type WriteResponses = {
  '/login': AuthResponse;
  '/posts': ApiResult & { post: PublicPost & { status: string; created_at: string } };
  '/articles': ApiResult & { submission: ArticleSubmission };
  '/about-page/officers': DataResult<AboutOfficer>;
  '/about-page/cbl/governance': DataResult<GovernanceDocument>;
  '/about-page/cbl/articles': DataResult<CBLArticle>;
} & {
  [Path in `/about-page/sections/${string}`]: DataResult<AboutSection>;
} & {
  [Path in `/about-page/documents/${string}`]: DataResult<AboutDocument>;
} & {
  [Path in `/about-page/officers/${string}`]: DataResult<AboutOfficer>;
} & {
  [Path in `/about-page/cbl/governance/${string}`]: DataResult<GovernanceDocument>;
} & {
  [Path in `/about-page/cbl/articles/${string}`]: DataResult<CBLArticle>;
} & {
  [Path in '/chapters/upload/image' | '/chapters/upload/document']: DataResult<{
    url: string;
    fileName: string;
    fileType?: string;
  }>;
};

// Infer known responses from literal endpoints and allow callers to provide their own type.
type InferResponse = { readonly inferResponse: unique symbol };
type ResponseFor<T, Path extends string, Responses> = [T] extends [InferResponse]
  ? Path extends keyof Responses ? Responses[Path] : ApiResult
  : T;

const getHeaders = (isMultipart = false) => {
  const headers: Record<string, string> = {};
  if (!isMultipart) {
    headers['Content-Type'] = 'application/json';
  }
  headers['Accept'] = 'application/json';

  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('page_user_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }
  return headers;
};

async function handleResponse(response: Response): Promise<unknown> {
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    // Response might not have JSON body
  }

  const details = data && typeof data === 'object' ? data : null;
  const message = details && 'message' in details ? details.message : undefined;

  if (response.status === 401) {
    const isLoginEndpoint = response.url.endsWith('/login');
    const onLoginPage = typeof window !== 'undefined' &&
      (window.location.pathname === '/member-login' ||
       window.location.pathname === '/org-login' ||
       window.location.pathname === '/admin-login');

    if (!isLoginEndpoint && !onLoginPage) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('page_user_token');
        localStorage.removeItem('page_user_payload');

        const path = window.location.pathname;
        if (path.includes('admin')) {
          window.location.href = '/admin-login';
        } else if (path.includes('org')) {
          window.location.href = '/org-login';
        } else {
          window.location.href = '/member-login';
        }
      }
      throw new Error('Session expired. Please log in again.');
    } else {
      throw Object.assign(new Error(String(message || 'Invalid credentials. Please try again.')), { status: 401 });
    }
  }

  if (!response.ok) {
    const errorMsg = message || `Request failed with status ${response.status}`;
    const errors = details && 'errors' in details ? details.errors : undefined;
    throw Object.assign(new Error(String(errorMsg)), { status: response.status, errors });
  }
  return data;
}

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

function request<T>(method: Method, endpoint: string, body?: BodyInit): Promise<T>;
async function request(
  method: Method,
  endpoint: string,
  body?: BodyInit,
): Promise<unknown> {
  const response = await fetch(BASE_URL + endpoint, {
    method,
    headers: getHeaders(body instanceof FormData),
    body,
  });
  return handleResponse(response);
}

export const api = {
  get: <T = InferResponse, Path extends string = string>(endpoint: Path) =>
    request<ResponseFor<T, Path, ReadResponses>>('GET', endpoint),
  delete: <T = ApiResult>(endpoint: string) => request<T>('DELETE', endpoint),
  post: <T = InferResponse, Path extends string = string>(endpoint: Path, body: unknown) =>
    request<ResponseFor<T, Path, WriteResponses>>('POST', endpoint, JSON.stringify(body)),
  patch: <T = InferResponse, Path extends string = string>(endpoint: Path, body: unknown) =>
    request<ResponseFor<T, Path, WriteResponses>>('PATCH', endpoint, JSON.stringify(body)),
  put: <T = InferResponse, Path extends string = string>(endpoint: Path, body: unknown) =>
    request<ResponseFor<T, Path, WriteResponses>>('PUT', endpoint, JSON.stringify(body)),
  postMultipart: <T = InferResponse, Path extends string = string>(endpoint: Path, body: FormData) =>
    request<ResponseFor<T, Path, WriteResponses>>('POST', endpoint, body),
  patchMultipart: <T = InferResponse, Path extends string = string>(endpoint: Path, body: FormData) =>
    request<ResponseFor<T, Path, WriteResponses>>('PATCH', endpoint, body),
};
