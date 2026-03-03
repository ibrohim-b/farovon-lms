import axios from 'axios';

// Create an Axios instance with base URL pointing to the FastAPI backend
const api = axios.create({
  baseURL: 'http://127.0.0.1:8000',
});

// Request interceptor to attach JWT token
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

// ─── Forum Boards API ────────────────────────────────────────────────────────
export const forumAPI = {
  // Boards
  getForums: () => api.get('/forums'),
  createForum: (data: { name: string; description?: string }) => api.post('/forums', data),
  updateForum: (forumId: number, data: { name?: string; description?: string }) =>
    api.put(`/forums/${forumId}`, data),
  deleteForum: (forumId: number) => api.delete(`/forums/${forumId}`),
  joinForum: (forumId: number) => api.post(`/forums/${forumId}/join`),

  // Threads
  getThreads: (forumId: number) => api.get(`/forums/${forumId}/threads`),
  createThread: (forumId: number, data: { title: string; body: string }) =>
    api.post(`/forums/${forumId}/threads`, data),
  getThread: (forumId: number, threadId: number) =>
    api.get(`/forums/${forumId}/threads/${threadId}`),
  updateThread: (forumId: number, threadId: number, data: { title?: string; body?: string }) =>
    api.put(`/forums/${forumId}/threads/${threadId}`, data),
  deleteThread: (forumId: number, threadId: number) =>
    api.delete(`/forums/${forumId}/threads/${threadId}`),
  archiveThread: (forumId: number, threadId: number) =>
    api.patch(`/forums/${forumId}/threads/${threadId}/archive`),
  pinThread: (forumId: number, threadId: number) =>
    api.patch(`/forums/${forumId}/threads/${threadId}/pin`),

  // Replies
  postReply: (forumId: number, threadId: number, data: { content: string }) =>
    api.post(`/forums/${forumId}/threads/${threadId}/replies`, data),
  updateReply: (forumId: number, threadId: number, replyId: number, data: { content: string }) =>
    api.put(`/forums/${forumId}/threads/${threadId}/replies/${replyId}`, data),
  deleteReply: (forumId: number, threadId: number, replyId: number) =>
    api.delete(`/forums/${forumId}/threads/${threadId}/replies/${replyId}`),
};

// Comments API
export const commentsAPI = {
  getLessonComments: (lessonId: number) => api.get(`/lessons/${lessonId}/comments`),
  postComment: (lessonId: number, data: { content: string; parent_id?: number }) =>
    api.post(`/lessons/${lessonId}/comments`, data),
  deleteComment: (lessonId: number, commentId: number) =>
    api.delete(`/lessons/${lessonId}/comments/${commentId}`),
};

export default api;
