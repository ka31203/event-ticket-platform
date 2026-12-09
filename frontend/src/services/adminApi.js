import { api } from "./api.js";

const unwrap = (response) => response.data?.data ?? response.data;

export const adminApi = {
  listAccounts: () => api.get("/admin/accounts").then(unwrap).then((data) => data.accounts),
  createAccount: (payload) => api.post("/admin/accounts", payload).then(unwrap).then((data) => data.account),
  updateAccount: (id, payload) => api.put(`/admin/accounts/${id}`, payload).then(unwrap).then((data) => data.account),
  deleteAccount: (id) => api.delete(`/admin/accounts/${id}`).then(unwrap).then((data) => data.deleted),

  listCustomers: () => api.get("/admin/customers").then(unwrap).then((data) => data.customers),
  createCustomer: (payload) => api.post("/admin/customers", payload).then(unwrap).then((data) => data.customer),
  updateCustomer: (id, payload) => api.put(`/admin/customers/${id}`, payload).then(unwrap).then((data) => data.customer),
  deleteCustomer: (id) => api.delete(`/admin/customers/${id}`).then(unwrap).then((data) => data.deleted),

  listRoles: () => api.get("/admin/roles").then(unwrap).then((data) => data.roles),
  createRole: (payload) => api.post("/admin/roles", payload).then(unwrap).then((data) => data.role),
  updateRole: (key, payload) => api.put(`/admin/roles/${key}`, payload).then(unwrap).then((data) => data.role),
  deleteRole: (key) => api.delete(`/admin/roles/${key}`).then(unwrap).then((data) => data.deleted),

  listOrders: (params = {}) => api.get("/admin/orders", { params }).then(unwrap).then((data) => data.orders),

  listRegions: () => api.get("/admin/regions").then(unwrap).then((data) => data.regions),
  createRegion: (payload) => api.post("/admin/regions", payload).then(unwrap).then((data) => data.region),
  updateRegion: (id, payload) => api.put(`/admin/regions/${id}`, payload).then(unwrap).then((data) => data.region),
  deleteRegion: (id) => api.delete(`/admin/regions/${id}`).then(unwrap).then((data) => data.deleted),

  listCategories: () => api.get("/admin/categories").then(unwrap).then((data) => data.categories),

  listEvents: () => api.get("/admin/events").then(unwrap).then((data) => data.events),
  createEvent: (payload) => api.post("/admin/events", payload).then(unwrap).then((data) => data.event),
  updateEvent: (id, payload) => api.put(`/admin/events/${id}`, payload).then(unwrap).then((data) => data.event),
  deleteEvent: (id) => api.delete(`/admin/events/${id}`).then(unwrap).then((data) => data.deleted),

  listTicketTypes: () => api.get("/admin/ticket-types").then(unwrap).then((data) => data.ticketTypes),
  createTicketType: (payload) => api.post("/admin/ticket-types", payload).then(unwrap).then((data) => data.ticketType),
  updateTicketType: (id, payload) => api.put(`/admin/ticket-types/${id}`, payload).then(unwrap).then((data) => data.ticketType),
  deleteTicketType: (id) => api.delete(`/admin/ticket-types/${id}`).then(unwrap).then((data) => data.deleted),
};

export const apiMessage = (error, fallback = "Không thể hoàn tất thao tác.") =>
  error?.response?.data?.message || fallback;
