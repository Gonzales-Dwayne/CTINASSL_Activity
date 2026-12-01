export const DATA_SOURCE = (
  import.meta.env.VITE_DATA_SOURCE || 'mongodb'
).toLowerCase();

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:5000'
    : window.location.origin)
).replace(/\/$/, '');
