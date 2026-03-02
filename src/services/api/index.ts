import axios from 'axios';

// Create an Axios instance with base URL pointing to the FastAPI backend
const api = axios.create({
  baseURL: 'http://127.0.0.1:8000',
});

// Request interceptor to attach JWT token (or in this mock, simple username token)
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default api;
