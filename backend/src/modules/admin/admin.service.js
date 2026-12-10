import bcrypt from "bcrypt";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/appError.js";
import { publicUser } from "../auth/auth.service.js";

const accountSelect = {
  id: true,
  name: true,
  email: true,
  avatar: true,
  phone: true,
  city: true,
  roleKey: true,
  status: true,
  createdAt: true,
  role: { select: { key: true, name: true } },
  _count: { select: { orders: true, tickets: true } },
};

const toAccountRow = (user) => ({
  ...publicUser(user),
  bookings: user._count?.orders || 0,
  tickets: user._count?.tickets || 0,
});

const toStatus = (value) => (value === "locked" ? "BLOCKED" : value === "active" ? "ACTIVE" : value);

function buildAccountWhere({ query, role, status }) {
  const where = {};
  const keyword = String(query || "").trim();
  if (keyword) {
    where.OR = [
      { name: { contains: keyword, mode: "insensitive" } },
      { email: { contains: keyword, mode: "insensitive" } },
      { city: { contains: keyword, mode: "insensitive" } },
    ];
  }
  if (role && role !== "all") where.roleKey = role;
  if (status && status !== "all") where.status = toStatus(status);
  return where;
}

async function ensureRole(roleKey) {
  const role = await prisma.role.findUnique({ where: { key: roleKey } });
  if (!role) throw new AppError(`Vai trò ${roleKey} không tồn tại`, 400);
  return role;
}

export async function listAccounts(params = {}) {
  const users = await prisma.user.findMany({
    where: buildAccountWhere(params),
    select: accountSelect,
    orderBy: { createdAt: "desc" },
  });
  return users.map(toAccountRow);
}

export async function listCustomers(params = {}) {
  return listAccounts({ ...params, role: "CUSTOMER" });
}

export async function createAccount({ name, email, password, phone, city, roleKey = "CUSTOMER", status = "active" }) {
  await ensureRole(roleKey);
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const user = await prisma.user.create({
      data: { name, email, passwordHash, phone, city, roleKey, status: toStatus(status) },
      select: accountSelect,
    });
    return toAccountRow(user);
  } catch (error) {
    if (error?.code === "P2002") throw new AppError("Email này đã được sử dụng", 409);
    throw error;
  }
}

export async function createCustomer(input) {
  return createAccount({ ...input, roleKey: "CUSTOMER" });
}

export async function updateAccount(id, input) {
  const data = { ...input };
  if (data.roleKey) await ensureRole(data.roleKey);
  if (data.status) data.status = toStatus(data.status);

  try {
    const user = await prisma.user.update({ where: { id }, data, select: accountSelect });
    return toAccountRow(user);
  } catch (error) {
    if (error?.code === "P2025") throw new AppError("Không tìm thấy tài khoản", 404);
    throw error;
  }
}

export async function deleteAccount(id, currentUserId) {
  const target = await prisma.user.findUnique({ where: { id }, select: { id: true, roleKey: true, name: true } });
  if (!target) throw new AppError("Không tìm thấy tài khoản", 404);
  if (target.id === currentUserId) throw new AppError("Không thể xoá tài khoản đang đăng nhập", 400);
  if (target.roleKey === "ADMIN") {
    const admins = await prisma.user.count({ where: { roleKey: "ADMIN" } });
    if (admins <= 1) throw new AppError("Không thể xoá quản trị viên cuối cùng", 400);
  }
  await prisma.user.delete({ where: { id } });
  return { id, name: target.name };
}

const roleWithCount = (role) => ({
  key: role.key,
  name: role.name,
  description: role.description,
  permissions: Array.isArray(role.permissions) ? role.permissions : [],
  isSystem: role.isSystem,
  createdAt: role.createdAt,
  updatedAt: role.updatedAt,
  userCount: role._count?.users || 0,
});


export async function listOrders({ query = "", status = "all" } = {}) {
  const keyword = String(query).trim();
  const where = {};
  if (keyword) {
    where.OR = [
      { orderCode: { contains: keyword, mode: "insensitive" } },
      { customerName: { contains: keyword, mode: "insensitive" } },
      { customerEmail: { contains: keyword, mode: "insensitive" } },
      { user: { name: { contains: keyword, mode: "insensitive" } } },
      { user: { email: { contains: keyword, mode: "insensitive" } } },
      { event: { title: { contains: keyword, mode: "insensitive" } } },
    ];
  }
  const statusMap = { paid: ["PAID", "SUCCESS"], pending: ["PENDING"], refunded: ["REFUNDED"] };
  if (statusMap[status]) where.paymentStatus = { in: statusMap[status] };

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { name: true, email: true } },
      event: { select: { title: true } },
      payment: { select: { method: true, status: true, transactionCode: true } },
    },
  });

  return orders.map((order) => {
    const paymentStatus = order.paymentStatus;
    const normalizedStatus = paymentStatus === "PAID" || paymentStatus === "SUCCESS"
      ? "paid"
      : paymentStatus === "PENDING"
        ? "pending"
        : paymentStatus === "REFUNDED"
          ? "refunded"
          : "cancelled";
    return {
      id: order.orderCode,
      customer: order.customerName || order.user?.name || order.user?.email || "—",
      email: order.customerEmail || order.user?.email || "",
      event: order.event?.title || "—",
      amount: Number(order.totalAmount),
      status: normalizedStatus,
      method: order.payment?.method || "—",
      transactionCode: order.payment?.transactionCode || "",
      receiptEmailStatus: order.receiptEmailStatus || null,
      receiptEmailError: order.receiptEmailError || null,
      createdAt: order.createdAt,
    };
  });
}
export async function listRoles() {
  const roles = await prisma.role.findMany({
    include: { _count: { select: { users: true } } },
    orderBy: [{ isSystem: "desc" }, { key: "asc" }],
  });
  return roles.map(roleWithCount);
}

export async function createRole({ key, name, description, permissions = [] }) {
  try {
    const role = await prisma.role.create({
      data: { key, name, description, permissions },
      include: { _count: { select: { users: true } } },
    });
    return roleWithCount(role);
  } catch (error) {
    if (error?.code === "P2002") throw new AppError("Khoá vai trò này đã tồn tại", 409);
    throw error;
  }
}

export async function updateRole(key, input) {
  try {
    const role = await prisma.role.update({
      where: { key },
      data: input,
      include: { _count: { select: { users: true } } },
    });
    return roleWithCount(role);
  } catch (error) {
    if (error?.code === "P2025") throw new AppError("Không tìm thấy vai trò", 404);
    throw error;
  }
}

export async function deleteRole(key) {
  const role = await prisma.role.findUnique({ where: { key }, include: { _count: { select: { users: true } } } });
  if (!role) throw new AppError("Không tìm thấy vai trò", 404);
  if (role.isSystem) throw new AppError("Không thể xoá vai trò hệ thống", 400);
  if (role._count.users > 0) throw new AppError("Vai trò này vẫn có tài khoản sử dụng", 400);
  await prisma.role.delete({ where: { key } });
  return { key };
}


function slugify(value) {
  return String(value || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);
}

async function uniqueSlug(model, base, excludeId) {
  const clean = slugify(base) || "item";
  let slug = clean;
  let i = 2;
  while (await prisma[model].findFirst({ where: { slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) }, select: { id: true } })) {
    slug = `${clean}-${i++}`;
  }
  return slug;
}

const eventStatusToUi = (status) => ({ PUBLISHED: "on-sale", DRAFT: "draft", COMPLETED: "ended", CANCELLED: "cancelled" }[status] || "draft");
const eventStatusFromUi = (status) => ({ "on-sale": "PUBLISHED", draft: "DRAFT", ended: "COMPLETED", cancelled: "CANCELLED" }[status] || status);

function mapEventRow(event) {
  const ticketTypes = (event.ticketTypes || []).map((t) => ({
    id: t.id,
    name: t.name,
    price: Number(t.price),
    total: t.quantity,
    sold: t.sold,
    note: t.description || "",
    status: t.status,
  }));
  const sold = ticketTypes.reduce((sum, t) => sum + (t.sold || 0), 0);
  const capacity = ticketTypes.reduce((sum, t) => sum + (t.total || 0), 0);
  const prices = ticketTypes.map((t) => t.price).filter((n) => Number.isFinite(n));
  const start = new Date(event.startDate);
  const end = new Date(event.endDate);
  return {
    id: event.slug || event.id,
    dbId: event.id,
    slug: event.slug,
    name: event.title,
    artist: event.organizer || "",
    category: event.category?.slug || "",
    locationId: event.region?.slug || "",
    venue: event.location,
    address: event.address,
    date: start.toISOString().slice(0, 10),
    time: start.toISOString().slice(11, 16),
    endTime: end.toISOString().slice(11, 16),
    priceFrom: prices.length ? Math.min(...prices) : 0,
    priceTo: prices.length ? Math.max(...prices) : 0,
    image: event.imageUrl || "",
    featured: event.featured,
    status: eventStatusToUi(event.status),
    capacity,
    sold,
    rating: 0,
    tags: [],
    organizer: { name: event.organizer || "SoundPass", description: "", phone: "", email: "" },
    description: event.description ? String(event.description).split(/\n\n+/).filter(Boolean) : [],
    highlights: [],
    seating: { type: "standing" },
    ticketTypes,
  };
}

export async function listRegions() {
  const regions = await prisma.region.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { events: true } } },
  });
  return regions.map((r) => ({ id: r.slug, dbId: r.id, name: r.name, slug: r.slug, shortName: r.name, region: r.description || "", eventCount: r._count.events }));
}

export async function createRegion({ name, slug, description }) {
  const finalSlug = await uniqueSlug("region", slug || name);
  const region = await prisma.region.create({ data: { name, slug: finalSlug, description: description || null } });
  return { id: region.slug, dbId: region.id, name: region.name, slug: region.slug, shortName: region.name, region: region.description || "", eventCount: 0 };
}

export async function updateRegion(id, input) {
  const existing = await prisma.region.findFirst({ where: { OR: [{ id }, { slug: id }] } });
  if (!existing) throw new AppError("Kh?ng t?m th?y khu v?c", 404);
  const data = { ...input };
  if (data.slug || data.name) data.slug = await uniqueSlug("region", data.slug || data.name, existing.id);
  if (data.description === undefined) delete data.description;
  const region = await prisma.region.update({ where: { id: existing.id }, data, include: { _count: { select: { events: true } } } });
  return { id: region.slug, dbId: region.id, name: region.name, slug: region.slug, shortName: region.name, region: region.description || "", eventCount: region._count.events };
}

export async function deleteRegion(id) {
  const existing = await prisma.region.findFirst({ where: { OR: [{ id }, { slug: id }] }, include: { _count: { select: { events: true } } } });
  if (!existing) throw new AppError("Kh?ng t?m th?y khu v?c", 404);
  if (existing._count.events > 0) throw new AppError("Kh?ng th? x?a khu v?c ?ang c? s? ki?n", 400);
  await prisma.region.delete({ where: { id: existing.id } });
  return { id: existing.slug };
}

export async function listEventsAdmin() {
  const events = await prisma.event.findMany({
    include: { region: true, category: true, ticketTypes: { orderBy: { createdAt: "asc" } } },
    orderBy: { createdAt: "desc" },
  });
  return events.map(mapEventRow);
}

async function resolveRegionCategory(regionId, categoryId) {
  const region = await prisma.region.findFirst({ where: { OR: [{ id: regionId }, { slug: regionId }] } });
  if (!region) throw new AppError("Khu v?c kh?ng t?n t?i", 400);
  const category = await prisma.category.findFirst({ where: { OR: [{ id: categoryId }, { slug: categoryId }] } });
  if (!category) throw new AppError("Danh m?c kh?ng t?n t?i", 400);
  return { region, category };
}

export async function createEvent(input) {
  const { region, category } = await resolveRegionCategory(input.regionId, input.categoryId);
  const slug = await uniqueSlug("event", input.slug || input.title);
  const startDate = new Date(input.startDate);
  const endDate = new Date(input.endDate);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) throw new AppError("Ng?y gi? kh?ng h?p l?", 400);
  const event = await prisma.event.create({
    data: {
      title: input.title,
      slug,
      description: input.description || "",
      imageUrl: input.imageUrl || null,
      location: input.location,
      address: input.address,
      organizer: input.organizer || "SoundPass",
      startDate,
      endDate,
      status: eventStatusFromUi(input.status || "PUBLISHED"),
      featured: Boolean(input.featured),
      regionId: region.id,
      categoryId: category.id,
    },
    include: { region: true, category: true, ticketTypes: true },
  });
  return mapEventRow(event);
}

export async function updateEvent(id, input) {
  const existing = await prisma.event.findFirst({ where: { OR: [{ id }, { slug: id }] } });
  if (!existing) throw new AppError("Kh?ng t?m th?y s? ki?n", 404);
  const data = {};
  if (input.title !== undefined) data.title = input.title;
  if (input.description !== undefined) data.description = input.description || "";
  if (input.imageUrl !== undefined) data.imageUrl = input.imageUrl || null;
  if (input.location !== undefined) data.location = input.location;
  if (input.address !== undefined) data.address = input.address;
  if (input.organizer !== undefined) data.organizer = input.organizer || "SoundPass";
  if (input.featured !== undefined) data.featured = Boolean(input.featured);
  if (input.status !== undefined) data.status = eventStatusFromUi(input.status);
  if (input.startDate !== undefined) {
    const d = new Date(input.startDate); if (Number.isNaN(d.getTime())) throw new AppError("Ng?y gi? b?t ??u kh?ng h?p l?", 400); data.startDate = d;
  }
  if (input.endDate !== undefined) {
    const d = new Date(input.endDate); if (Number.isNaN(d.getTime())) throw new AppError("Ng?y gi? k?t th?c kh?ng h?p l?", 400); data.endDate = d;
  }
  if (input.slug || input.title) data.slug = await uniqueSlug("event", input.slug || input.title || existing.title, existing.id);
  if (input.regionId || input.categoryId) {
    const { region, category } = await resolveRegionCategory(input.regionId || existing.regionId, input.categoryId || existing.categoryId);
    data.regionId = region.id;
    data.categoryId = category.id;
  }
  const event = await prisma.event.update({ where: { id: existing.id }, data, include: { region: true, category: true, ticketTypes: { orderBy: { createdAt: "asc" } } } });
  return mapEventRow(event);
}

export async function deleteEvent(id) {
  const existing = await prisma.event.findFirst({ where: { OR: [{ id }, { slug: id }] }, include: { _count: { select: { orders: true, tickets: true, ticketTypes: true } } } });
  if (!existing) throw new AppError("Kh?ng t?m th?y s? ki?n", 404);
  if (existing._count.orders > 0 || existing._count.tickets > 0) throw new AppError("Kh?ng th? x?a s? ki?n ?? c? ??n/v?", 400);
  await prisma.ticketType.deleteMany({ where: { eventId: existing.id } });
  await prisma.event.delete({ where: { id: existing.id } });
  return { id: existing.slug };
}

export async function listTicketTypesAdmin() {
  const tickets = await prisma.ticketType.findMany({ include: { event: { select: { id: true, slug: true, title: true } } }, orderBy: [{ event: { startDate: "desc" } }, { createdAt: "asc" }] });
  return tickets.map((t) => ({
    id: t.id,
    eventId: t.event?.slug || t.eventId,
    eventDbId: t.eventId,
    eventName: t.event?.title || "",
    name: t.name,
    description: t.description || "",
    price: Number(t.price),
    total: t.quantity,
    sold: t.sold,
    status: t.status,
  }));
}

export async function createTicketType(input) {
  const event = await prisma.event.findFirst({ where: { OR: [{ id: input.eventId }, { slug: input.eventId }] } });
  if (!event) throw new AppError("S? ki?n kh?ng t?n t?i", 400);
  const t = await prisma.ticketType.create({ data: { eventId: event.id, name: input.name, description: input.description || null, price: input.price, quantity: input.quantity, sold: input.sold || 0, status: input.status || "ACTIVE" }, include: { event: { select: { slug: true, title: true } } } });
  return { id: t.id, eventId: t.event.slug, eventName: t.event.title, name: t.name, description: t.description || "", price: Number(t.price), total: t.quantity, sold: t.sold, status: t.status };
}

export async function updateTicketType(id, input) {
  const existing = await prisma.ticketType.findUnique({ where: { id } });
  if (!existing) throw new AppError("Kh?ng t?m th?y lo?i v?", 404);
  const data = {};
  for (const k of ["name", "description", "price", "quantity", "sold", "status"]) if (input[k] !== undefined) data[k] = input[k];
  const t = await prisma.ticketType.update({ where: { id }, data, include: { event: { select: { slug: true, title: true } } } });
  return { id: t.id, eventId: t.event.slug, eventName: t.event.title, name: t.name, description: t.description || "", price: Number(t.price), total: t.quantity, sold: t.sold, status: t.status };
}

export async function deleteTicketType(id) {
  const existing = await prisma.ticketType.findUnique({ where: { id }, include: { _count: { select: { orderItems: true, tickets: true } } } });
  if (!existing) throw new AppError("Kh?ng t?m th?y lo?i v?", 404);
  if (existing._count.orderItems > 0 || existing._count.tickets > 0) throw new AppError("Kh?ng th? x?a lo?i v? ?? c? ??n/v?", 400);
  await prisma.ticketType.delete({ where: { id } });
  return { id };
}

export async function listCategories() {
  return prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, slug: true } });
}
