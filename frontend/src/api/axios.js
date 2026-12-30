import axios from 'axios';
export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', withCredentials: true });
export const errorMessage = (error) =>
  error.response?.data?.message || error.message || 'Something went wrong.';
export default api;
