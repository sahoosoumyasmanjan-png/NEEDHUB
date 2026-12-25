import axios from 'axios';

// Production backend URL - configured via environment variables
const baseURL = import.meta.env.VITE_API_URL || (() => {
  // Auto-detect backend in production
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
    // In production on Vercel, use the Render backend directly
    return 'https://needhub-1-u87n.onrender.com/api';
  }
  // Fallback for local development
  return '/api';
})();

const api = axios.create({
  baseURL,
  withCredentials: true,
});

export default api;
