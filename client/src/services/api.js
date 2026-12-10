/**
 * InkSpace API Client
 * Facilitates communication between the React frontend and the Express + MongoDB backend.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL?.replace(/\/+$/, '') ||
  (import.meta.env.DEV ? 'http://localhost:4000' : '');

function apiUrl(path) {
  if (!API_BASE_URL) {
    throw new Error('VITE_API_URL is not configured for this deployment.');
  }
  return `${API_BASE_URL}${path}`;
}

export function getGoogleOAuthStartUrl(redirectPath = '/dashboard') {
  if (!API_BASE_URL) return '';
  return `${API_BASE_URL}/api/auth/google?redirect=${encodeURIComponent(redirectPath)}`;
}

/**
 * Checks backend server connectivity.
 * @returns {Promise<{ online: boolean, data?: any }>}
 */
export async function checkBackendHealth() {
  try {
    const res = await fetch(apiUrl('/api/health'), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return { online: false };
    const data = await res.json();
    return { online: true, data };
  } catch {
    return { online: false };
  }
}

/**
 * Fetches published articles with search, category filtering, sorting, and pagination.
 */
export async function fetchPublishedPosts({
  search = '',
  category = 'all',
  sortBy = 'newest',
  featured = false,
  page = 1,
  limit = 6,
} = {}) {
  const query = new URLSearchParams();
  if (search && search.trim()) query.set('search', search.trim());
  if (category && category !== 'all') query.set('category', category);
  if (sortBy) query.set('sortBy', sortBy);
  if (featured) query.set('featured', 'true');
  if (page) query.set('page', String(page));
  if (limit) query.set('limit', String(limit));

  const res = await fetch(apiUrl(`/api/posts?${query.toString()}`), {
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Failed to fetch articles from backend`);
  }

  return await res.json();
}

/**
 * Fetches a single published post by slug from the backend.
 */
export async function fetchPostBySlug(slug) {
  const res = await fetch(apiUrl(`/api/posts/${encodeURIComponent(slug)}`), {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Article not found on server`);
  }

  return await res.json();
}

async function authRequest(endpoint, { method = 'POST', payload } = {}) {
  const url = apiUrl(endpoint);
  let response;
  try {
    response = await fetch(url, {
      method,
      credentials: 'include',
      headers: {
        ...(payload ? { 'Content-Type': 'application/json' } : {}),
        Accept: 'application/json',
      },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });
  } catch {
    throw new Error('Unable to reach the InkSpace API. Check the server and VITE_API_URL.');
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('The InkSpace API returned an invalid response.');
  }

  if (!response.ok) {
    const error = new Error(result.error || 'Request failed.');
    error.status = response.status;
    throw error;
  }

  return result;
}

export function getAuthProviders() {
  return authRequest('/api/auth/providers', { method: 'GET' });
}

export function registerAccount({ fullName, email, password }) {
  return authRequest('/api/auth/register', {
    payload: {
      fullName,
      email,
      password,
    },
  });
}

export function loginAccount({ email, password, rememberMe = true }) {
  return authRequest('/api/auth/login', {
    payload: { email, password, rememberMe },
  });
}

export function authenticateWithGoogle(credential) {
  return authRequest('/api/auth/google', {
    payload: { credential },
  });
}

export function getCurrentSession() {
  return authRequest('/api/auth/me', { method: 'GET' });
}

export function logoutAccount() {
  return authRequest('/api/auth/logout', { payload: {} });
}

export function logoutAllDevices() {
  return authRequest('/api/auth/logout-all', { payload: {} });
}

export function updateAccountProfile({ name, avatar, headline, bio }) {
  return authRequest('/api/auth/profile', {
    method: 'PATCH',
    payload: {
      ...(name !== undefined ? { fullName: name } : {}),
      ...(avatar !== undefined ? { profilePicture: avatar } : {}),
      ...(headline !== undefined ? { headline } : {}),
      ...(bio !== undefined ? { bio } : {}),
    },
  });
}

export function createPost(postData) {
  return authRequest('/api/posts', {
    method: 'POST',
    payload: postData,
  });
}

export function fetchMyPosts() {
  return authRequest('/api/posts/my/posts', { method: 'GET' });
}

export function fetchPostById(id) {
  return authRequest(`/api/posts/id/${encodeURIComponent(id)}`, { method: 'GET' });
}

export function updatePost(id, postData) {
  return authRequest(`/api/posts/${encodeURIComponent(id)}`, {
    method: 'PUT',
    payload: postData,
  });
}

export function deletePost(id) {
  return authRequest(`/api/posts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function toggleLikePost(id) {
  return authRequest(`/api/posts/${encodeURIComponent(id)}/like`, {
    method: 'POST',
    payload: {},
  });
}

export function fetchAllPostsAdmin() {
  return authRequest('/api/posts/admin/all', { method: 'GET' });
}

export function toggleFeaturePostApi(id) {
  return authRequest(`/api/posts/${encodeURIComponent(id)}/feature`, {
    method: 'PATCH',
    payload: {},
  });
}

export async function fetchComments(slug) {
  const res = await fetch(apiUrl(`/api/comments/post/${encodeURIComponent(slug)}`), {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Failed to fetch comments`);
  }
  return await res.json();
}

export function postComment(payload) {
  return authRequest('/api/comments', {
    method: 'POST',
    payload,
  });
}

export function fetchAdminComments(status = 'all') {
  const query = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
  return authRequest(`/api/comments${query}`, { method: 'GET' });
}

export function moderateAdminComment(id, { status, flagReason = '' }) {
  return authRequest(`/api/comments/${encodeURIComponent(id)}/moderate`, {
    method: 'PATCH',
    payload: { status, flagReason },
  });
}

export function deleteAdminCommentApi(id) {
  return authRequest(`/api/comments/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function fetchAdminUsers({ role = 'all', search = '' } = {}) {
  const query = new URLSearchParams();
  if (role && role !== 'all') query.set('role', role);
  if (search && search.trim()) query.set('search', search.trim());
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return authRequest(`/api/users${suffix}`, { method: 'GET' });
}

export function updateAdminUserApi(id, { role, status }) {
  return authRequest(`/api/users/${encodeURIComponent(id)}/role`, {
    method: 'PATCH',
    payload: {
      ...(role !== undefined ? { role } : {}),
      ...(status !== undefined ? { status } : {}),
    },
  });
}

export function deleteAdminUserApi(id) {
  return authRequest(`/api/users/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function fetchAdminOverviewStats() {
  return authRequest('/api/users/stats/overview', { method: 'GET' });
}
