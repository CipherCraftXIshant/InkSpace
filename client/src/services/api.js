/**
 * InkSpace API Client
 * Facilitates communication between the React frontend and the Express backend.
 * Falls back gracefully if the backend is unreachable.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL?.replace(/\/+$/, '') ||
  (import.meta.env.DEV ? 'http://localhost:4000' : '');

function apiUrl(path) {
  if (!API_BASE_URL) {
    throw new Error('VITE_API_URL is not configured for this deployment.');
  }
  return `${API_BASE_URL}${path}`;
}

/**
 * Checks backend server connectivity.
 * @returns {Promise<{ online: boolean, data?: any }>}
 */
export async function checkBackendHealth() {
  try {
    const res = await fetch(apiUrl('/api/health'), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(3000), // 3-second timeout
    });
    if (!res.ok) return { online: false };
    const data = await res.json();
    return { online: true, data };
  } catch {
    return { online: false };
  }
}

/**
 * Fetches published articles with search, category filtering, and pagination.
 *
 * @param {Object} options
 * @param {string} [options.search]
 * @param {string} [options.category]
 * @param {number} [options.page=1]
 * @param {number} [options.limit=6]
 * @returns {Promise<{ success: boolean, data: Array<any>, pagination: any }>}
 */
export async function fetchPublishedPosts({ search = '', category = 'all', page = 1, limit = 6 } = {}) {
  const query = new URLSearchParams();
  if (search && search.trim()) query.set('search', search.trim());
  if (category && category !== 'all') query.set('category', category);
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
 *
 * @param {string} slug
 * @returns {Promise<{ success: boolean, data: any }>}
 */
export async function fetchPostBySlug(slug) {
  const res = await fetch(apiUrl(`/api/posts/${encodeURIComponent(slug)}`), {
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
    const error = new Error(result.error || 'Authentication request failed.');
    error.status = response.status;
    throw error;
  }

  return result;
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

export function loginAccount({ email, password }) {
  return authRequest('/api/auth/login', {
    payload: { email, password },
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
