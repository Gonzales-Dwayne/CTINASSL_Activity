export const DATA_SOURCE = (
  import.meta.env.VITE_DATA_SOURCE || 'mongodb'
).toLowerCase();

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? '' : window.location.origin)
).replace(/\/$/, '');
