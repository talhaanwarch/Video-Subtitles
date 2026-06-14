import axios from 'axios';


// Create axios instance with base configuration
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000',
  headers: {
    'Content-Type': 'application/json',
  },
});


// Request interceptor to add auth token and log requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      window.location.href = '/auth/login';
    }
    return Promise.reject(error);
  }
);

export interface ImportFromUrlPayload {
  url: string;
  title: string;
  description?: string;
  videoQuality: string;
  config: unknown;
}

// Import a video from a link (Cobalt-backed); mirrors the upload flow server-side.
export async function importFromUrl(payload: ImportFromUrlPayload) {
  const response = await api.post('/api/video/import-url', payload);
  return response.data;
}

export default api;