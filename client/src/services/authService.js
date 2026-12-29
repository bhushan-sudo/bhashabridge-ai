import { api } from '../lib/api.js';

/** Thin wrapper over the /api/v1/auth endpoints. No logic lives here. */
export const authService = {
  register: (payload) => api.post('/auth/register', payload).then((res) => res.data.data),

  login: (payload) => api.post('/auth/login', payload).then((res) => res.data.data),

  logout: () => api.post('/auth/logout').then((res) => res.data),

  forgotPassword: (email, redirectTo) => api
    .post('/auth/forgot-password', redirectTo ? { email, redirectTo } : { email })
    .then((res) => res.data.data),

  resetPassword: (payload) => api.post('/auth/reset-password', payload).then((res) => res.data.data),

  getMe: () => api.get('/auth/me').then((res) => res.data.data.user),

  updateMe: (payload) => api.patch('/auth/me', payload).then((res) => res.data.data.user),
};
