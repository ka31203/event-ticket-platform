import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { send } from "../utils/response.js";

const router = Router();

const eventStatusToUi = (status) => ({ PUBLISHED: "on-sale", DRAFT: "draft", COMPLETED: "ended", CANCELLED: "cancelled" }[status] || "draft");

function mapEvent(event) {
  const ticketTypes = (event.ticketTypes || []).map((t) => ({
    id: t.id,
    name: t.name,
    price: Number(t.price),
    total: t.quantity,
    sold: t.sold,
    note: t.description || "",
    status: t.status,
  }));
  const prices = ticketTypes.map((t) => t.price);
  const start = new Date(event.startDate);
  const end = new Date(event.endDate);
  return {
    id: event.slug || event.id,
    dbId: event.id,
    name: event.title,
    artist: event.organizer || "",
    category: event.category?.slug || "",
    categoryName: event.category?.name || "",
    locationId: event.region?.slug || "",
    locationName: event.region?.name || "",
    venue: event.location,
    address: event.address,
    date: start.toISOString().slice(0, 10),
    time: start.toISOString().slice(11, 16),
    endTime: end.toISOString().slice(11, 16),
    priceFrom: prices.length ? Math.min(...prices) : 0,
    priceTo: prices.length ? Math.max(...prices) : 0,
    image: event.imageUrl || "",
    tone: "#1f3040",
    featured: Boolean(event.featured),
    status: eventStatusToUi(event.status),
    capacity: ticketTypes.reduce((s, t) => s + t.total, 0),
    sold: ticketTypes.reduce((s, t) => s + t.sold, 0),
    rating: 4.8,
    tags: [],
    organizer: { name: event.organizer || "SoundPass", description: "", phone: "", email: "" },
    description: event.description ? String(event.description).split(/\n\n+/).filter(Boolean) : ["Th?ng tin s? ki?n ?ang ???c c?p nh?t."],
    highlights: [],
    seating: { type: "standing" },
    ticketTypes,
  };
}

router.get("/events", asyncHandler(async (_req, res) => {
  const events = await prisma.event.findMany({
    where: { status: { in: ["PUBLISHED", "COMPLETED"] } },
    include: { region: true, category: true, ticketTypes: { where: { status: { in: ["ACTIVE", "SOLD_OUT", "INACTIVE"] } }, orderBy: { createdAt: "asc" } } },
    orderBy: [{ startDate: "asc" }, { createdAt: "desc" }],
  });
  send(res, { events: events.map(mapEvent) });
}));

router.get("/events/:id", asyncHandler(async (req, res) => {
  const event = await prisma.event.findFirst({
    where: { OR: [{ slug: req.params.id }, { id: req.params.id }], status: { in: ["PUBLISHED", "COMPLETED", "CANCELLED"] } },
    include: { region: true, category: true, ticketTypes: { orderBy: { createdAt: "asc" } } },
  });
  if (!event) return res.status(404).json({ success: false, message: "Kh?ng t?m th?y s? ki?n" });
  send(res, { event: mapEvent(event) });
}));

router.get("/regions", asyncHandler(async (_req, res) => {
  const regions = await prisma.region.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { events: true } } } });
  send(res, { regions: regions.map((r) => ({ id: r.slug, dbId: r.id, name: r.name, shortName: r.name, region: r.description || "", lat: 10.7769, lng: 106.7009, eventCount: r._count.events })) });
}));

router.get("/categories", asyncHandler(async (_req, res) => {
  const categories = await prisma.category.findMany({ orderBy: { name: "asc" } });
  send(res, { categories: [{ id: "all", name: "T?t c?", description: "To?n b? s? ki?n" }, ...categories.map((c) => ({ id: c.slug, dbId: c.id, name: c.name, description: c.description || "" }))] });
}));

export default router;
