import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/auth.middleware.js";
import { prisma } from "../lib/prisma.js";
import { AppError } from "../utils/appError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { send } from "../utils/response.js";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { createMomoPayment, momoConfigured, newPaymentRequestId, queryMomoPayment, verifyMomoIpn } from "./payments.js";

const router = Router();
const createOrderSchema = z.object({
  eventId: z.string().min(1),
  items: z.array(z.object({ ticketTypeId: z.string().min(1), quantity: z.number().int().min(1).max(8), seatCodes: z.array(z.string().min(1).max(12)).max(8).default([]) })).min(1).max(12),
  promoCode: z.enum(["", "SOUNDPASS10", "SINHVIEN"]).optional().default(""),
  paymentMethod: z.enum(["MOMO", "MBBANK"]).optional().default("MOMO"),
  customer: z.object({ name: z.string().trim().min(2).max(100), email: z.string().trim().email().transform((value) => value.toLowerCase()), phone: z.string().trim().max(20).optional().default("") }).optional(),
});

const formatVnd = (value) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(value || 0));
const escapeHtml = (value) => String(value ?? "").replace(/[&<>\"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;",
})[character]);

const safeReceiptError = (value) => String(value || "Unknown email error")
  .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[email]")
  .replace(/re_[A-Za-z0-9]+/g, "[redacted]")
  .replace(/\s+/g, " ")
  .trim()
  .slice(0, 400);

async function recordReceiptEmailFailure(orderId, message) {
  await prisma.order.update({
    where: { id: orderId },
    data: { receiptEmailStatus: "FAILED", receiptEmailError: safeReceiptError(message) },
  }).catch((error) => console.error("Could not save receipt email failure status:", error?.code || "unknown"));
}

async function sendPaymentSuccessEmail(orderId, { alreadyClaimed = false } = {}) {
  try {
    if (!alreadyClaimed) {
      const claim = await prisma.order.updateMany({
        where: { id: orderId, paymentStatus: "PAID", receiptEmailStatus: null },
        data: { receiptEmailStatus: "PENDING", receiptEmailError: null },
      });
      if (!claim.count) return false;
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: { select: { name: true, email: true } },
        event: { select: { title: true } },
        items: { include: { ticketType: { select: { name: true } } } },
        tickets: { select: { ticketCode: true } },
        payment: { select: { method: true } },
      },
    });
    if (!order || order.paymentStatus !== "PAID") return false;

    const to = order.customerEmail || order.user?.email;
    if (!to) {
      await recordReceiptEmailFailure(orderId, "No customer email address is saved on the order.");
      return false;
    }
    const name = order.customerName || order.user?.name || "bạn";
    const total = formatVnd(order.totalAmount);
    const method = order.payment?.method === "MBBANK" ? "MB Bank (SePay)" : "MoMo";
    const ticketCodes = (order.tickets || []).map((t) => t.ticketCode).filter(Boolean);
    const itemLines = (order.items || []).map((item) => `- ${item.ticketType?.name || "Vé"} x${item.quantity}: ${formatVnd(item.subtotal)}`).join("\n");
    const itemHtml = (order.items || []).map((item) => `<li>${escapeHtml(item.ticketType?.name || "Vé")} x${item.quantity} — ${formatVnd(item.subtotal)}</li>`).join("");
    const safeName = escapeHtml(name);
    const safeEventName = escapeHtml(order.event?.title || "-");
    const safeOrderCode = escapeHtml(order.orderCode);
    const safeTicketCodes = ticketCodes.map(escapeHtml);
    const safeTo = escapeHtml(to);

    const subject = `[SoundPass] Thanh toán thành công - ${order.orderCode}`;
    const text = [
      `Xin chào ${name},`,
      "",
      `Thanh toán cho đơn hàng ${order.orderCode} đã thành công.`,
      `Sự kiện: ${order.event?.title || "-"}`,
      `Tổng tiền: ${total}`,
      `Phương thức: ${method}`,
      "",
      "Chi tiết vé:",
      itemLines || "- Vé tham dự",
      ...(ticketCodes.length ? ["", `Mã vé: ${ticketCodes.join(", ")}`] : []),
      "",
      "Bạn có thể xem vé trong mục \"Vé của tôi\" trên SoundPass.",
    ].join("\n");
    const html = `
      <div style="font-family:Arial,Helvetica,sans-serif;line-height:1.6;color:#17212b;max-width:640px">
        <h2 style="margin:0 0 12px;color:#111b25">Thanh toán thành công</h2>
        <p>Xin chào <strong>${safeName}</strong>,</p>
        <p>Đơn hàng <strong>${safeOrderCode}</strong> đã được thanh toán thành công.</p>
        <p><strong>Sự kiện:</strong> ${safeEventName}<br/>
        <strong>Tổng tiền:</strong> ${total}<br/>
        <strong>Phương thức:</strong> ${method}</p>
        <p><strong>Email nhận đơn:</strong> ${safeTo}</p>
        <p><strong>Chi tiết vé:</strong></p>
        <ul>${itemHtml || "<li>Vé tham dự</li>"}</ul>
        ${safeTicketCodes.length ? `<p><strong>Mã vé:</strong> ${safeTicketCodes.join(", ")}</p>` : ""}
        <p>Hãy lưu mã đơn để tra cứu và liên hệ hỗ trợ. Bạn cũng có thể xem vé trong mục <strong>Vé của tôi</strong> trên SoundPass.</p>
        <p style="color:#7a838c;font-size:12px;margin-top:20px">Email tự động từ SoundPass.${env.SUPPORT_EMAIL ? ` Cần hỗ trợ? Trả lời email này hoặc liên hệ ${escapeHtml(env.SUPPORT_EMAIL)}.` : ""}</p>
      </div>`;

    const resendApiKey = env.RESEND_API_KEY || env.RESEND_API_BLAI;
    if (resendApiKey && env.MAIL_FROM) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendApiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: env.MAIL_FROM, to: [to], reply_to: env.SUPPORT_EMAIL || undefined, subject, html, text }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) {
        const responseBody = await response.json().catch(() => ({}));
        const errorMessage = `Resend HTTP ${response.status}${responseBody.name ? ` (${responseBody.name})` : ""}${responseBody.message ? `: ${responseBody.message}` : ""}`;
        console.error("Payment success email (Resend) failed:", response.status, responseBody.name || "provider_error");
        await recordReceiptEmailFailure(orderId, errorMessage);
        return false;
      }
      await prisma.order.update({ where: { id: orderId }, data: { receiptEmailSentAt: new Date(), receiptEmailStatus: "SENT", receiptEmailError: null } });
      return true;
    }

    if (env.SMTP_USER && env.SMTP_PASS) {
      const transport = nodemailer.createTransport({
        host: env.SMTP_HOST || "smtp.gmail.com",
        port: env.SMTP_PORT || 587,
        secure: Number(env.SMTP_PORT || 587) === 465,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS.replace(/\s/g, "") },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      });
      await transport.sendMail({ from: env.MAIL_FROM || `Soundpass <${env.SMTP_USER}>`, to, replyTo: env.SUPPORT_EMAIL || undefined, subject, html, text });
      await prisma.order.update({ where: { id: orderId }, data: { receiptEmailSentAt: new Date(), receiptEmailStatus: "SENT", receiptEmailError: null } });
      return true;
    }
    console.warn("Payment success email not sent: email provider configuration is incomplete.");
    const configurationError = resendApiKey
      ? "MAIL_FROM is not configured. Set it to an address on a domain verified in Resend, for example Soundpass <receipts@yourdomain.com>. The onboarding@resend.dev sender is for testing only."
      : "No email provider configured. Set RESEND_API_KEY and MAIL_FROM, or SMTP_USER and SMTP_PASS.";
    await recordReceiptEmailFailure(orderId, configurationError);
    return false;
  } catch (error) {
    console.error("Payment success email failed:", error?.code || error?.name || "unknown");
    await recordReceiptEmailFailure(orderId, `${error?.code || error?.name || "Email error"}: ${error?.message || "provider request failed"}`);
    return false;
  }
}

const publicOrder = (order, fallbackEmail) => ({
  id: order.id,
  orderCode: order.orderCode,
  status: order.status,
  paymentStatus: order.paymentStatus,
  totalAmount: Number(order.totalAmount),
  paymentMethod: order.payment?.method || "MOMO",
  customerEmail: order.customerEmail || fallbackEmail || null,
  receiptEmailStatus: order.receiptEmailStatus || null,
  receiptEmailError: order.receiptEmailError || null,
  paymentDetail: order.payment?.method === "MBBANK" ? {
    bank: "MB Bank",
    bin: "970422",
    account: env.MBANK_ACCOUNT_NUMBER,
    holder: env.MBANK_ACCOUNT_NAME,
    transferNote: `SOUNDPASS ${order.orderCode}`,
  } : undefined,
  expiresAt: order.expiresAt,
  event: { id: order.event.slug, title: order.event.title, imageUrl: order.event.imageUrl, location: order.event.location, startDate: order.event.startDate },
  items: order.items.map((item) => ({ name: item.ticketType.name, quantity: item.quantity, price: Number(item.price), seatCodes: item.seatCodes })),
});

function issuedBooking(order, fallbackEmail) {
  const ticketCodes = order.tickets.map((ticket) => ticket.qrCode || ticket.ticketCode);
  return {
    id: order.orderCode,
    eventId: order.event.slug,
    event: {
      id: order.event.slug,
      name: order.event.title,
      image: order.event.imageUrl || "",
      venue: order.event.location || "",
      address: order.event.address || "",
      date: order.event.startDate?.toISOString?.().slice(0, 10) || "",
      time: order.event.startDate?.toISOString?.().slice(11, 16) || "",
      locationId: order.event.region?.slug || "",
    },
    status: "confirmed",
    paymentStatus: "PAID",
    bookedAt: order.createdAt,
    seats: order.items.flatMap((item) => item.seatCodes),
    zone: order.items[0]?.ticketTypeId || "",
    zoneName: order.items.map((item) => item.ticketType.name).join(", "),
    unitPrice: Number(order.items[0]?.price || 0),
    quantity: order.items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: order.items.reduce((sum, item) => sum + Number(item.subtotal), 0),
    fee: 0,
    discount: 0,
    total: Number(order.totalAmount),
    paymentMethod: order.payment?.method === "MBBANK" ? "MB Bank" : "MoMo",
    customerEmail: order.customerEmail || fallbackEmail || null,
    receiptEmailStatus: order.receiptEmailStatus || null,
    receiptEmailError: order.receiptEmailError || null,
    qrValue: ticketCodes[0] || "",
    ticketCodes,
    customer: {},
  };
}

async function releaseInventory(tx, order) {
  for (const item of order.items) {
    if (order.paymentStatus !== "PENDING") continue;
    await tx.ticketType.update({ where: { id: item.ticketTypeId }, data: { reserved: { decrement: item.quantity } } });
  }
  await tx.seatReservation.deleteMany({ where: { orderId: order.id } });
}

async function issuePaidOrder(orderId, requestId, transId) {
  let paid = false;
  await prisma.$transaction(async (tx) => {
    const current = await tx.order.findUnique({ where: { id: orderId }, include: { items: true, payment: true } });
    if (current.paymentStatus !== "PENDING" || current.payment.requestId !== requestId || current.payment.transactionCode) return;
    if (!transId) return;
    const reservedSeatCount = current.items.reduce((sum, item) => sum + item.seatCodes.length, 0);
    if (reservedSeatCount) {
      const activeReservations = await tx.seatReservation.count({ where: { orderId, expiresAt: { gt: new Date() } } });
      if (activeReservations < reservedSeatCount) return;
    }
    await tx.payment.update({ where: { orderId }, data: { transactionCode: transId } });
    for (const item of current.items) {
      await tx.ticketType.update({ where: { id: item.ticketTypeId }, data: { reserved: { decrement: item.quantity }, sold: { increment: item.quantity } } });
      for (let index = 0; index < item.quantity; index += 1) {
        const ticketCode = `TKT-${randomBytes(12).toString("hex").toUpperCase()}`;
        const seatCode = item.seatCodes[index] || null;
        if (seatCode) await tx.seatReservation.deleteMany({ where: { orderId, eventId: current.eventId, seatCode } });
        await tx.ticket.create({ data: { ticketCode, orderId, userId: current.userId, eventId: current.eventId, ticketTypeId: item.ticketTypeId, seatCode, qrCode: ticketCode } });
      }
    }
    await tx.seatReservation.deleteMany({ where: { orderId } });
    await tx.payment.update({ where: { orderId }, data: { status: "PAID", paidAt: new Date() } });
    await tx.order.update({ where: { id: orderId }, data: { status: "PAID", paymentStatus: "PAID" } });
    paid = true;
  });
  if (paid) await sendPaymentSuccessEmail(orderId);
  return paid;
}

router.post("/", authenticate, asyncHandler(async (req, res) => {
  const input = createOrderSchema.parse(req.body);
  if (input.paymentMethod === "MOMO" && !momoConfigured()) throw new AppError("MoMo chưa được cấu hình. Vui lòng liên hệ quản trị viên.", 503);
    if (input.paymentMethod === "MBBANK" && !env.MBANK_ACCOUNT_NUMBER) {
    throw new AppError("Thanh toan MB Bank chua duoc cau hinh day du tren may chu (thieu so tai khoan MB).", 503);
  }
  const now = new Date();
    const event = await prisma.event.findFirst({ where: { slug: input.eventId, status: { in: ["PUBLISHED", "COMPLETED"] } }, include: { ticketTypes: { where: { status: { in: ["ACTIVE", "SOLD_OUT"] } } } } });
  if (!event) throw new AppError("Sự kiện không tồn tại.", 404);

    const requested = input.items.map((item) => {
    const ticket = event.ticketTypes.find(
      (t) => t.id === item.ticketTypeId || t.name === item.ticketTypeId || t.id === `${event.slug}__${item.ticketTypeId}` || t.id.endsWith(`__${item.ticketTypeId}`),
    );
    if (!ticket) throw new AppError("Loại vé không hợp lệ.", 400);
    if (item.seatCodes.length && item.quantity !== item.seatCodes.length) {
      throw new AppError("Ghế chọn không khớp với số vé. Vui lòng tải lại sơ đồ ghế.", 400);
    }
    return { ticket, quantity: item.quantity, seatCodes: item.seatCodes };
  });
  const selectedSeats = requested.flatMap((item) => item.seatCodes);
  if (new Set(selectedSeats).size !== selectedSeats.length) throw new AppError("Có ghế bị chọn lặp lại.", 400);
  if (requested.some((item) => item.seatCodes.length) && requested.some((item) => !item.seatCodes.length)) {
    throw new AppError("Không thể trộn ghế có số và vé đứng trong một đơn.", 400);
  }
  const subtotal = requested.reduce((sum, item) => sum + Number(item.ticket.price) * item.quantity, 0);
  const fee = Math.round(subtotal * 0.02);
  const discount = input.promoCode === "SOUNDPASS10" ? Math.round(subtotal * 0.1) : input.promoCode === "SINHVIEN" ? Math.min(50000, subtotal) : 0;
  const amount = subtotal + fee - discount;
  const orderCode = `SP${Date.now().toString(36).toUpperCase()}${newPaymentRequestId().slice(0, 6).toUpperCase()}`;
  const requestId = newPaymentRequestId();
  const expiresAt = new Date(Date.now() + (input.paymentMethod === "MBBANK" ? 30 : 10) * 60 * 1000);

  const order = await prisma.$transaction(async (tx) => {
    for (const item of requested) {
      const reserved = await tx.ticketType.updateMany({
        where: { id: item.ticket.id, status: { in: ["ACTIVE", "SOLD_OUT"] }, quantity: { gte: item.ticket.sold + item.ticket.reserved + item.quantity } },
        data: { reserved: { increment: item.quantity }, status: "ACTIVE" },
      });
      if (!reserved.count) throw new AppError(`Vé ${item.ticket.name} đã hết hoặc vừa được người khác đặt.`, 409);
    }
    const created = await tx.order.create({
      data: {
        orderCode, userId: req.user.id, eventId: event.id,
        customerName: input.customer?.name || req.user.name,
        customerEmail: input.customer?.email || req.user.email,
        totalAmount: amount, expiresAt,
        items: { create: requested.map((item) => ({ ticketTypeId: item.ticket.id, quantity: item.quantity, price: item.ticket.price, subtotal: Number(item.ticket.price) * item.quantity, seatCodes: item.seatCodes })) },
        payment: { create: { amount, method: input.paymentMethod, requestId, status: "PENDING" } },
      },
      include: { event: true, items: { include: { ticketType: true } }, payment: true },
    });
    if (selectedSeats.length) {
      await tx.seatReservation.deleteMany({ where: { eventId: event.id, seatCode: { in: selectedSeats }, expiresAt: { lte: now } } });
      const soldSeats = await tx.ticket.findMany({ where: { eventId: event.id, seatCode: { in: selectedSeats }, status: { not: "CANCELLED" } }, select: { seatCode: true } });
      if (soldSeats.length) throw new AppError(`Ghế đã bán: ${soldSeats.map((seat) => seat.seatCode).join(", ")}`, 409);
      try {
        await tx.seatReservation.createMany({
          data: selectedSeats.map((seatCode) => ({ id: randomUUID(), eventId: event.id, seatCode, orderId: created.id, expiresAt })),
        });
      } catch (error) {
        // @@unique([eventId, seatCode]) chặn 2 người cùng giữ 1 ghế; trả 409 thay vì 500.
        if (error?.code === "P2002") throw new AppError("Ghế vừa được người khác giữ. Vui lòng tải lại sơ đồ ghế và chọn lại.", 409);
        throw error;
      }
    }
    return created;
  });

  if (input.paymentMethod === "MBBANK") {
    const orderWithDetails = await prisma.order.findUnique({ where: { id: order.id }, include: { event: true, items: { include: { ticketType: true } }, payment: true } });
    return send(res, { order: publicOrder(orderWithDetails, input.customer?.email || req.user.email) }, 201);
  }

  try {
    const momo = await createMomoPayment({ orderCode, amount, requestId, description: `Thanh toan ve ${orderCode}` });
    send(res, { order: publicOrder(order, input.customer?.email || req.user.email), payUrl: momo.payUrl }, 201);
  } catch (error) {
    await prisma.$transaction(async (tx) => {
      await releaseInventory(tx, order);
      await tx.payment.update({ where: { orderId: order.id }, data: { status: "FAILED" } });
      await tx.order.update({ where: { id: order.id }, data: { status: "FAILED", paymentStatus: "FAILED" } });
    });
    throw error;
  }
}));

router.get("/:orderCode", authenticate, asyncHandler(async (req, res) => {
  let order = await prisma.order.findFirst({ where: { orderCode: req.params.orderCode, userId: req.user.id }, include: { event: true, items: { include: { ticketType: true } }, tickets: true, payment: true } });
  if (!order) throw new AppError("Không tìm thấy đơn hàng.", 404);
  if (order.paymentStatus === "PENDING") {
    if (order.payment?.method === "MBBANK") {
      if (order.expiresAt && order.expiresAt <= new Date()) {
        const changed = await prisma.$transaction(async (tx) => {
          const current = await tx.order.findUnique({ where: { id: order.id }, include: { items: true, payment: true } });
          if (current.paymentStatus !== "PENDING") return current;
          await releaseInventory(tx, current);
          await tx.payment.update({ where: { orderId: current.id }, data: { status: "FAILED" } });
          await tx.order.update({ where: { id: current.id }, data: { status: "FAILED", paymentStatus: "FAILED" } });
          return tx.order.findUnique({ where: { id: current.id }, include: { event: true, items: { include: { ticketType: true } }, payment: true } });
        });
        return send(res, publicOrder(changed, req.user.email));
      }
      return send(res, publicOrder(order, req.user.email));
    }
    const status = await queryMomoPayment({ orderCode: order.orderCode, requestId: order.payment.requestId });
    if (status?.resultCode === 0 && Number(status.amount) === Number(order.totalAmount) && String(status.orderId) === order.orderCode && status.transId && (!order.expiresAt || order.expiresAt > new Date())) {
      await issuePaidOrder(order.id, order.payment.requestId, String(status.transId));
      order = await prisma.order.findFirst({ where: { id: order.id, userId: req.user.id }, include: { event: true, items: { include: { ticketType: true } }, tickets: true, payment: true } });
      return send(res, issuedBooking(order, req.user.email));
    }
    if (order.expiresAt && order.expiresAt > new Date()) {
      return send(res, publicOrder(order, req.user.email));
    }
    const changed = await prisma.$transaction(async (tx) => {
      const current = await tx.order.findUnique({ where: { id: order.id }, include: { items: true, event: true, tickets: true, payment: true } });
      if (current.paymentStatus !== "PENDING") return current;
      if (current.payment?.transactionCode) return current;
      await releaseInventory(tx, current);
      await tx.payment.update({ where: { orderId: current.id }, data: { status: "FAILED" } });
      await tx.order.update({ where: { id: current.id }, data: { status: "FAILED", paymentStatus: "FAILED" } });
      return tx.order.findUnique({ where: { id: current.id }, include: { event: true, items: { include: { ticketType: true } }, tickets: true } });
    });
    return send(res, changed.paymentStatus === "PAID" ? issuedBooking(changed, req.user.email) : publicOrder(changed, req.user.email));
  }
  if (order.paymentStatus === "PAID" && !order.receiptEmailStatus) {
    await sendPaymentSuccessEmail(order.id);
    order = await prisma.order.findFirst({ where: { id: order.id, userId: req.user.id }, include: { event: true, items: { include: { ticketType: true } }, tickets: true, payment: true } });
  }
  send(res, order.paymentStatus === "PAID" ? issuedBooking(order, req.user.email) : publicOrder(order, req.user.email));
}));

router.post("/:orderCode/resend-receipt", authenticate, asyncHandler(async (req, res) => {
  const order = await prisma.order.findFirst({
    where: { orderCode: req.params.orderCode, userId: req.user.id },
    select: { id: true, paymentStatus: true, receiptEmailStatus: true, receiptEmailError: true, customerEmail: true },
  });
  if (!order) throw new AppError("Không tìm thấy đơn hàng.", 404);
  if (order.paymentStatus !== "PAID") throw new AppError("Chỉ gửi lại biên nhận cho đơn đã thanh toán.", 409);
  if (order.receiptEmailStatus === "SENT") {
    return send(res, { receiptEmailStatus: "SENT", customerEmail: order.customerEmail || req.user.email });
  }
  if (order.receiptEmailStatus !== "FAILED") {
    throw new AppError("Đơn chưa ghi nhận email lỗi hoặc email đang được gửi.", 409);
  }

  const claim = await prisma.order.updateMany({
    where: { id: order.id, paymentStatus: "PAID", receiptEmailStatus: "FAILED" },
    data: { receiptEmailStatus: "PENDING", receiptEmailError: null },
  });
  if (!claim.count) throw new AppError("Email đang được gửi hoặc đã được gửi rồi.", 409);

  await sendPaymentSuccessEmail(order.id, { alreadyClaimed: true });
  const updated = await prisma.order.findUnique({
    where: { id: order.id },
    select: { receiptEmailStatus: true, receiptEmailError: true, customerEmail: true },
  });
  return send(res, {
    receiptEmailStatus: updated.receiptEmailStatus,
    receiptEmailError: updated.receiptEmailError || null,
    customerEmail: updated.customerEmail || req.user.email,
  });
}));

router.post("/momo/ipn", asyncHandler(async (req, res) => {
  const payload = req.body;
  if (!verifyMomoIpn(payload)) return res.status(204).end();
  if (payload.partnerCode !== env.MOMO_PARTNER_CODE) return res.status(204).end();
  const order = await prisma.order.findUnique({ where: { orderCode: String(payload.orderId) }, include: { items: true, payment: true } });
  if (!order || !order.payment || order.payment.requestId !== payload.requestId || order.payment.method !== "MOMO" || Number(order.totalAmount) !== Number(payload.amount) || Number(order.payment.amount) !== Number(payload.amount) || !payload.transId) return res.status(204).end();
  if (order.paymentStatus !== "PENDING") return res.status(204).end();

  let paidResult = Number(payload.resultCode) === 0;
  if (paidResult && order.expiresAt && order.expiresAt <= new Date()) {
    const status = await queryMomoPayment({ orderCode: order.orderCode, requestId: order.payment.requestId });
    paidResult = status?.resultCode === 0 && Number(status.amount) === Number(order.totalAmount) && String(status.transId) === String(payload.transId);
  }

  if (!paidResult) {
    if (order.payment.transactionCode) return res.status(204).end();
    await prisma.$transaction(async (tx) => {
      const current = await tx.order.findUnique({ where: { id: order.id }, include: { items: true, payment: true } });
      if (current.paymentStatus !== "PENDING") return;
      if (current.payment?.transactionCode) return;
      await releaseInventory(tx, current);
      await tx.payment.update({ where: { orderId: order.id }, data: { status: "FAILED" } });
      await tx.order.update({ where: { id: order.id }, data: { status: "FAILED", paymentStatus: "FAILED" } });
    });
    return res.status(204).end();
  }

  await issuePaidOrder(order.id, order.payment.requestId, String(payload.transId));
  res.status(204).end();
}));

function secureWebhookKeyMatches(header) {
  if (!env.SEPAY_WEBHOOK_API_KEY) return false;
  const expected = Buffer.from(`Apikey ${env.SEPAY_WEBHOOK_API_KEY}`);
  const actual = Buffer.from(String(header || ""));
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function normalizeSepayPayload(payload = {}) {
  // Supports both SePay my.sepay.vn webhook (transferType in/out, transferAmount, accountNumber, id)
  // and BankHub IPN (transfer_type credit/debit, amount, account_number, transaction_id).
  const transferType = String(payload.transfer_type ?? payload.transferType ?? "").toLowerCase();
  const isCredit = transferType === "credit" || transferType === "in";
  const transactionId = String(payload.transaction_id ?? payload.id ?? "").trim();
  const amount = Number(payload.amount ?? payload.transferAmount);
  const accountNumber = String(payload.account_number ?? payload.accountNumber ?? "").trim();
  const content = String(payload.content ?? "").toUpperCase();
  const gateway = String(payload.gateway ?? "").toLowerCase();
  const receivedAt = payload.transaction_date || payload.transactionDate || null;
  return { isCredit, transactionId, amount, accountNumber, content, gateway, receivedAt, currency: payload.currency };
}

router.post("/sepay/webhook", asyncHandler(async (req, res) => {
  if (!secureWebhookKeyMatches(req.get("authorization"))) return res.status(401).json({ success: false, message: "Unauthorized" });
  const payload = normalizeSepayPayload(req.body || {});
  if (payload.gateway && payload.gateway !== "mbbank") return res.status(201).json({ success: true, ignored: true });
  if (!payload.isCredit) return res.status(201).json({ success: true, ignored: true });
  const { transactionId, content, amount, accountNumber } = payload;
  if (!transactionId || !Number.isSafeInteger(amount) || amount <= 0) return res.status(201).json({ success: true, matched: false, invalidPayload: true });
  if (payload.currency && String(payload.currency).toUpperCase() !== "VND") return res.status(201).json({ success: true, matched: false });
  if (!env.MBANK_ACCOUNT_NUMBER || accountNumber !== env.MBANK_ACCOUNT_NUMBER) {
    return res.status(201).json({ success: true, matched: false });
  }

  const orderCode = content.match(/SOUNDPASS\s+([A-Z0-9]+)/)?.[1];
  const order = await prisma.order.findFirst({
    where: {
      paymentStatus: "PENDING",
      payment: { method: "MBBANK", status: "PENDING" },
      orderCode: orderCode || "__NO_ORDER_MATCH__",
    },
    include: { items: true, payment: true },
  });
  if (!order || Number(order.totalAmount) !== amount || Number(order.payment.amount) !== amount) {
    return res.status(201).json({ success: true, matched: false });
  }
  if (order.expiresAt && order.expiresAt <= new Date()) return res.status(201).json({ success: true, matched: false, expired: true });

  await issuePaidOrder(order.id, order.payment.requestId, transactionId);
  const paid = await prisma.order.findUnique({ where: { id: order.id }, select: { paymentStatus: true, payment: { select: { paidAt: true } } } });
  if (paid?.paymentStatus === "PAID") {
    const receivedAt = payload.receivedAt ? new Date(payload.receivedAt) : null;
    console.info("SePay MB payment confirmed", JSON.stringify({ orderCode: order.orderCode, transactionId, receivedAt: receivedAt && !Number.isNaN(receivedAt.getTime()) ? receivedAt.toISOString() : null, confirmedAt: paid.payment.paidAt?.toISOString() || new Date().toISOString() }));
  }
  res.status(201).json({ success: true, matched: paid?.paymentStatus === "PAID" });
}));

router.get("/", authenticate, asyncHandler(async (req, res) => {
  const orders = await prisma.order.findMany({
    where: { userId: req.user.id, paymentStatus: "PAID" },
    orderBy: { createdAt: "desc" },
    include: { event: true, items: { include: { ticketType: true } }, tickets: true, payment: true },
  });
  send(res, orders.map(issuedBooking));
}));

export default router;
