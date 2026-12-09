import { api } from "./api.js";
const unwrap = (response) => response.data?.data ?? response.data;

export const catalogApi = {
  listEvents: () => api.get("/catalog/events").then(unwrap).then((d) => d.events || []),
  getEvent: (id) => api.get(`/catalog/events/${encodeURIComponent(id)}`).then(unwrap).then((d) => d.event),
  listRegions: () => api.get("/catalog/regions").then(unwrap).then((d) => d.regions || []),
  listCategories: () => api.get("/catalog/categories").then(unwrap).then((d) => d.categories || []),
};
