// Legacy helpers kept for compatibility; pages should prefer API-provided names.
let _locations = []; let _categories = [];
export const setEventMeta = ({ locations = [], categories = [] } = {}) => { _locations = locations; _categories = categories; };
const getLocation = (id) => _locations.find((l) => l.id === id);
const getCategory = (id) => _categories.find((c) => c.id === id);

export const eventLocationName = (event) => event.locationName || getLocation(event.locationId)?.name || "Đang cập nhật";

export const eventCategoryName = (event) => event.categoryName || getCategory(event.category)?.name || "Khác";

export const isUpcomingEvent = (event, now = new Date()) => {
  if (["ended", "cancelled"].includes(event.status)) return false;
  const start = new Date(`${event.date}T${event.time || "00:00"}:00`);
  return !Number.isNaN(start.getTime()) && start >= now;
};

export const remainingTickets = (event) =>
  (event.ticketTypes || []).reduce((sum, type) => sum + Math.max(0, type.total - type.sold), 0);

export const isSoldOut = (event) => remainingTickets(event) === 0 && (event.ticketTypes || []).length > 0;

export const soldPercent = (event) => {
  if (!event.capacity) return 0;
  return Math.min(100, Math.round((event.sold / event.capacity) * 100));
};

export const minTicketPrice = (event) =>
  (event.ticketTypes || []).reduce(
    (min, type) => (type.price < min ? type.price : min),
    event.ticketTypes?.[0]?.price ?? event.priceFrom,
  );

export const ticketStatus = (type) => {
  const remaining = Math.max(0, type.total - type.sold);
  if (remaining === 0) return "sold-out";
  if (remaining <= type.total * 0.15) return "low";
  return "available";
};
