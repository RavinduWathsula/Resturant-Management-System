import { api } from '../axios';

export const authApi = {
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  refresh: () => api.post('/auth/refresh').then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  updateProfile: (payload) => api.patch('/auth/profile', payload).then((r) => r.data),
  changePassword: (payload) => api.patch('/auth/change-password', payload).then((r) => r.data),
  forgotPassword: (payload) => api.post('/auth/forgot-password', payload).then((r) => r.data),
  resetPassword: (payload) => api.post('/auth/reset-password', payload).then((r) => r.data),
};

export const dashboardApi = {
  overview: () => api.get('/dashboard/overview').then((r) => r.data),
};

export const staffApi = {
  departments: () => api.get('/staff/departments').then((r) => r.data),
  list: (params) => api.get('/staff', { params }).then((r) => r.data),
  get: (id) => api.get(`/staff/${id}`).then((r) => r.data),
  create: (payload) => api.post('/staff', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/staff/${id}`, payload).then((r) => r.data),
  toggleActivation: (id, isActive) =>
    api.patch(`/staff/${id}/activation`, { isActive }).then((r) => r.data),
  resetPassword: (id, newPassword) =>
    api.post(`/staff/${id}/reset-password`, { newPassword }).then((r) => r.data),
  uploadAvatar: (id, dataUrl) =>
    api.post(`/staff/${id}/avatar`, { dataUrl }).then((r) => r.data),
};

export const rolesApi = {
  list: () => api.get('/roles').then((r) => r.data),
  permissions: () => api.get('/roles/permissions').then((r) => r.data),
  create: (payload) => api.post('/roles', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/roles/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/roles/${id}`).then((r) => r.data),
};

export const tablesApi = {
  listSections: () => api.get('/tables/sections').then((r) => r.data),
  createSection: (payload) => api.post('/tables/sections', payload).then((r) => r.data),
  listWaiters: () => api.get('/tables/waiters').then((r) => r.data),
  list: (params) => api.get('/tables', { params }).then((r) => r.data),
  create: (payload) => api.post('/tables', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/tables/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/tables/${id}`).then((r) => r.data),
  updateStatus: (id, payload) => api.patch(`/tables/${id}/status`, payload).then((r) => r.data),
  assignWaiter: (id, waiterId) => api.patch(`/tables/${id}/assign-waiter`, { waiterId }).then((r) => r.data),
  transfer: (payload) => api.post('/tables/transfer', payload).then((r) => r.data),
  combine: (tableIds) => api.post('/tables/combine', { tableIds }).then((r) => r.data),
  separate: (combinedGroupId) => api.post('/tables/separate', { combinedGroupId }).then((r) => r.data),
  history: (id) => api.get(`/tables/${id}/history`).then((r) => r.data),
};

export const reservationsApi = {
  list: (params) => api.get('/reservations', { params }).then((r) => r.data),
  availableTables: (params) => api.get('/reservations/available-tables', { params }).then((r) => r.data),
  create: (payload) => api.post('/reservations', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/reservations/${id}`, payload).then((r) => r.data),
  updateStatus: (id, payload) => api.patch(`/reservations/${id}/status`, payload).then((r) => r.data),
};

export const settingsApi = {
  get: () => api.get('/settings').then((r) => r.data),
  update: (payload) => api.put('/settings', payload).then((r) => r.data),
};

export const auditApi = {
  list: (params) => api.get('/audit-logs', { params }).then((r) => r.data),
};
