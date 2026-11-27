import axios from 'axios';

/**
 * Reads a cookie value by name from document.cookie.
 */
function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^|;\\s*)(' + name + ')=([^;]*)'));
  return match ? decodeURIComponent(match[3]) : null;
}

export const api = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request Interceptor: Automatically injects X-CSRF-Token header on mutating requests
api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toUpperCase();
  const mutatingMethods = ['POST', 'PUT', 'PATCH', 'DELETE'];

  if (mutatingMethods.includes(method)) {
    const csrfToken = getCookie('csrf_token');
    if (csrfToken) {
      config.headers['X-CSRF-Token'] = csrfToken;
    }
  }

  return config;
});

// Response Interceptor: Handles unauthorized session expiry
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // If backend reports session invalid or expired, notify or handle redirect
    if (error.response && error.response.status === 401) {
      // Session expired or unauthenticated
    }
    return Promise.reject(error);
  }
);

