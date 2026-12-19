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

const handleResponse = async (response: Response) => {
  let data;
  try {
    data = await response.json();
  } catch {
    // Response might not have JSON body
  }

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
      const errorMsg = data?.message || 'Invalid credentials. Please try again.';
      throw Object.assign(new Error(errorMsg), { status: 401 });
    }
  }

  if (!response.ok) {
    const errorMsg = data?.message || `Request failed with status ${response.status}`;
    throw Object.assign(new Error(errorMsg), { status: response.status, errors: data?.errors });
  }
  return data;
};

async function request<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  endpoint: string,
  body?: BodyInit,
): Promise<T> {
  const response = await fetch(BASE_URL + endpoint, {
    method,
    headers: getHeaders(body instanceof FormData),
    body,
  });
  return handleResponse(response);
}

export const api = {
  get: <T = any>(endpoint: string) => request<T>('GET', endpoint),
  delete: <T = any>(endpoint: string) => request<T>('DELETE', endpoint),
  post: <T = any>(endpoint: string, body: unknown) =>
    request<T>('POST', endpoint, JSON.stringify(body)),
  patch: <T = any>(endpoint: string, body: unknown) =>
    request<T>('PATCH', endpoint, JSON.stringify(body)),
  put: <T = any>(endpoint: string, body: unknown) =>
    request<T>('PUT', endpoint, JSON.stringify(body)),
  postMultipart: <T = any>(endpoint: string, body: FormData) =>
    request<T>('POST', endpoint, body),
  patchMultipart: <T = any>(endpoint: string, body: FormData) =>
    request<T>('PATCH', endpoint, body),
};
