import { api } from '../axios';

const pendingPublicGets = new Map();

function sharePendingPublicGet(key, request) {
  const pending = pendingPublicGets.get(key);
  if (pending) return pending;

  const promise = request();
  pendingPublicGets.set(key, promise);
  const clear = () => {
    if (pendingPublicGets.get(key) === promise) pendingPublicGets.delete(key);
  };
  promise.then(clear, clear);
  return promise;
}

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

export const menuApi = {
  listCategories: () => api.get('/menu/categories').then((r) => r.data),
  createCategory: (payload) => api.post('/menu/categories', payload).then((r) => r.data),
  updateCategory: (id, payload) => api.patch(`/menu/categories/${id}`, payload).then((r) => r.data),
  deleteCategory: (id) => api.delete(`/menu/categories/${id}`).then((r) => r.data),
  listItems: (params) => api.get('/menu/items', { params }).then((r) => r.data),
  getItem: (id) => api.get(`/menu/items/${id}`).then((r) => r.data),
  createItem: (payload) => api.post('/menu/items', payload).then((r) => r.data),
  updateItem: (id, payload) => api.patch(`/menu/items/${id}`, payload).then((r) => r.data),
  updateAvailability: (id, payload) =>
    api.patch(`/menu/items/${id}/availability`, payload).then((r) => r.data),
  uploadImage: (id, dataUrl) => api.post(`/menu/items/${id}/image`, { dataUrl }).then((r) => r.data),
  deleteItem: (id) => api.delete(`/menu/items/${id}`).then((r) => r.data),
};

export const publicMenuApi = {
  listCategories: (config = {}) => sharePendingPublicGet('menu-categories', () => api.get('/public/menu/categories', config)).then((r) => r.data),
  listItems: (params = {}, config = {}) => sharePendingPublicGet(`menu-items:${JSON.stringify(params)}`, () => api.get('/public/menu/items', { ...config, params })).then((r) => r.data),
};

export const publicOffersApi = {
  list: (config = {}) => api.get('/public/offers', config).then((r) => r.data),
};

export const publicReservationsApi = {
  create: (payload) => api.post('/public/reservations', payload).then((r) => r.data),
};

export const publicContactApi = {
  get: (config = {}) => sharePendingPublicGet('restaurant-contact', () => api.get('/public/contact', config)).then((r) => r.data),
};

export const recipesApi = {
  listIngredients: () => api.get('/recipes/ingredients').then((r) => r.data),
  list: () => api.get('/recipes').then((r) => r.data),
  getByMenuItem: (menuItemId) => api.get(`/recipes/menu-item/${menuItemId}`).then((r) => r.data),
  save: (menuItemId, payload) => api.put(`/recipes/menu-item/${menuItemId}`, payload).then((r) => r.data),
};

export const ordersApi = {
  waiterDashboard: () => api.get('/orders/waiter-dashboard').then((r) => r.data),
  list: (params) => api.get('/orders', { params }).then((r) => r.data),
  get: (id) => api.get(`/orders/${id}`).then((r) => r.data),
  create: (payload) => api.post('/orders', payload).then((r) => r.data),
  addItems: (id, items) => api.post(`/orders/${id}/items`, { items }).then((r) => r.data),
  removeItem: (id, itemId) => api.delete(`/orders/${id}/items/${itemId}`).then((r) => r.data),
  updateStatus: (id, payload) => api.patch(`/orders/${id}/status`, payload).then((r) => r.data),
  cancel: (id, reason) => api.post(`/orders/${id}/cancel`, { reason }).then((r) => r.data),
  transferTable: (id, payload) => api.post(`/orders/${id}/transfer-table`, payload).then((r) => r.data),
  merge: (payload) => api.post('/orders/merge', payload).then((r) => r.data),
  split: (id, payload) => api.post(`/orders/${id}/split`, payload).then((r) => r.data),
};

export const kdsApi = {
  stations: () => api.get('/kds/stations').then((r) => r.data),
  tickets: (params) => api.get('/kds/tickets', { params }).then((r) => r.data),
  updateTicketStatus: (id, status) =>
    api.patch(`/kds/tickets/${id}/status`, { status }).then((r) => r.data),
  updateItemStatus: (itemId, status) =>
    api.patch(`/kds/ticket-items/${itemId}/status`, { status }).then((r) => r.data),
  reportIssue: (payload) => api.post('/kds/report-issue', payload).then((r) => r.data),
};

export const posApi = {
  config: () => api.get('/pos/config').then((r) => r.data),
  adjustBill: (orderId, payload) =>
    api.patch(`/pos/orders/${orderId}/bill`, payload).then((r) => r.data),
  recordPayments: (payload) => api.post('/pos/payments', payload).then((r) => r.data),
  receipt: (orderId) => api.get(`/pos/receipt/${orderId}`).then((r) => r.data),
  listPayments: (params) => api.get('/pos/payments', { params }).then((r) => r.data),
  listRefunds: () => api.get('/pos/refunds').then((r) => r.data),
  requestRefund: (payload) => api.post('/pos/refunds', payload).then((r) => r.data),
  reviewRefund: (id, decision) =>
    api.patch(`/pos/refunds/${id}/review`, { decision }).then((r) => r.data),
  listCashSessions: () => api.get('/pos/cash-sessions').then((r) => r.data),
  openCashSession: (payload) => api.post('/pos/cash-sessions/open', payload).then((r) => r.data),
  closeCashSession: (id, payload) =>
    api.post(`/pos/cash-sessions/${id}/close`, payload).then((r) => r.data),
};

export const inventoryApi = {
  overview: () => api.get('/inventory/overview').then((r) => r.data),
  listIngredients: (params) => api.get('/inventory/ingredients', { params }).then((r) => r.data),
  createIngredient: (payload) => api.post('/inventory/ingredients', payload).then((r) => r.data),
  updateIngredient: (id, payload) =>
    api.patch(`/inventory/ingredients/${id}`, payload).then((r) => r.data),
  adjustStock: (payload) => api.post('/inventory/adjust', payload).then((r) => r.data),
  transferStock: (payload) => api.post('/inventory/transfer', payload).then((r) => r.data),
  listWastage: () => api.get('/inventory/wastage').then((r) => r.data),
  recordWastage: (payload) => api.post('/inventory/wastage', payload).then((r) => r.data),
  listMovements: (params) => api.get('/inventory/movements', { params }).then((r) => r.data),
  updateTrigger: (stockConsumptionTrigger) =>
    api.patch('/inventory/consumption-trigger', { stockConsumptionTrigger }).then((r) => r.data),
};

export const suppliersApi = {
  list: (params) => api.get('/suppliers', { params }).then((r) => r.data),
  get: (id) => api.get(`/suppliers/${id}`).then((r) => r.data),
  create: (payload) => api.post('/suppliers', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/suppliers/${id}`, payload).then((r) => r.data),
};

export const purchasesApi = {
  list: (params) => api.get('/purchases', { params }).then((r) => r.data),
  get: (id) => api.get(`/purchases/${id}`).then((r) => r.data),
  create: (payload) => api.post('/purchases', payload).then((r) => r.data),
  approve: (id) => api.patch(`/purchases/${id}/approve`).then((r) => r.data),
  receive: (id, payload) => api.post(`/purchases/${id}/receive`, payload).then((r) => r.data),
  recordPayment: (id, amount) => api.patch(`/purchases/${id}/payment`, { amount }).then((r) => r.data),
};

export const attendanceApi = {
  me: () => api.get('/attendance/me').then((r) => r.data),
  clockIn: (notes = '') => api.post('/attendance/clock-in', { notes }).then((r) => r.data),
  clockOut: (notes = '') => api.post('/attendance/clock-out', { notes }).then((r) => r.data),
  list: (params) => api.get('/attendance', { params }).then((r) => r.data),
  listCorrections: () => api.get('/attendance/corrections').then((r) => r.data),
  requestCorrection: (payload) => api.post('/attendance/corrections', payload).then((r) => r.data),
  reviewCorrection: (id, decision) =>
    api.patch(`/attendance/corrections/${id}/review`, { decision }).then((r) => r.data),
  listShifts: () => api.get('/attendance/shifts').then((r) => r.data),
  createShift: (payload) => api.post('/attendance/shifts', payload).then((r) => r.data),
  listSchedule: (params) => api.get('/attendance/schedule', { params }).then((r) => r.data),
  assignShift: (payload) => api.post('/attendance/schedule', payload).then((r) => r.data),
  listShiftChanges: () => api.get('/attendance/shift-changes').then((r) => r.data),
  requestShiftChange: (payload) => api.post('/attendance/shift-changes', payload).then((r) => r.data),
  reviewShiftChange: (id, decision) =>
    api.patch(`/attendance/shift-changes/${id}/review`, { decision }).then((r) => r.data),
  listLeaves: () => api.get('/attendance/leaves').then((r) => r.data),
  applyLeave: (payload) => api.post('/attendance/leaves', payload).then((r) => r.data),
  reviewLeave: (id, decision) =>
    api.patch(`/attendance/leaves/${id}/review`, { decision }).then((r) => r.data),
};

export const expensesApi = {
  listCategories: () => api.get('/expenses/categories').then((r) => r.data),
  createCategory: (payload) => api.post('/expenses/categories', payload).then((r) => r.data),
  list: (params) => api.get('/expenses', { params }).then((r) => r.data),
  create: (payload) => api.post('/expenses', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/expenses/${id}`, payload).then((r) => r.data),
  review: (id, payload) => api.post(`/expenses/${id}/review`, payload).then((r) => r.data),
  voidExpense: (id, reason) => api.post(`/expenses/${id}/void`, { reason }).then((r) => r.data),
  exportCsv: (params) => api.get('/expenses/export', { params, responseType: 'blob' }).then((r) => r.data),
};

export const reportsApi = {
  analytics: (params) => api.get('/reports/analytics', { params }).then((r) => r.data),
  getReport: (type, params) => api.get(`/reports/${type}`, { params }).then((r) => r.data),
  exportReport: (type, params) =>
    api.get(`/reports/${type}/export`, { params, responseType: 'blob' }).then((r) => r.data),
};

export const notificationsApi = {
  list: (params) => api.get('/notifications', { params }).then((r) => r.data),
  markRead: (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.patch('/notifications/read-all').then((r) => r.data),
  announce: (payload) => api.post('/notifications/announce', payload).then((r) => r.data),
};

export const settingsApi = {
  get: () => api.get('/settings').then((r) => r.data),
  update: (payload) => api.put('/settings', payload).then((r) => r.data),
  getPreferences: () => api.get('/settings/preferences').then((r) => r.data),
  updatePreferences: (payload) => api.put('/settings/preferences', payload).then((r) => r.data),
};

export const auditApi = {
  list: (params) => api.get('/audit-logs', { params }).then((r) => r.data),
  exportCsv: (params) => api.get('/audit-logs/export', { params, responseType: 'blob' }).then((r) => r.data),
};
