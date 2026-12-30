// Luồng vé: QR chỉ tồn tại sau khi đơn ở trạng thái PAID.
import { buildVietQrPayload } from "./vietqr.js";

export const PAYMENT_PAID = "PAID";
export const PAYMENT_PENDING = "PENDING";

export const BANK_ACCOUNT = {
  bank: "MB Bank (Ngân hàng Quân đội)",
  bin: "970422",
  account: "0001165164898",
  holder: "QUACH MANH KHA",
};

export const isBookingPaid = (booking) => {
  if (!booking) return false;
  if (booking.paymentStatus) return booking.paymentStatus === PAYMENT_PAID;

  // Dữ liệu cũ chưa có paymentStatus thì coi như đã thanh toán.
  return ["confirmed", "paid", "used"].includes(booking.status);
};

export const buildQrValue = (booking) => {
  if (!booking) return "";
  const seatPart = booking.seats?.length
    ? booking.seats.join(",")
    : `${booking.zone || "general"}x${booking.quantity || 1}`;
  return `SOUNDPASS|${booking.id}|${booking.eventId}|${seatPart}`;
};

// QR dùng để thanh toán (khác QR vé). Luôn kèm số tiền + nội dung đối soát.
export const buildPaymentQrValue = (booking) => {
  if (!booking) return "";
  const detail = booking.paymentDetail || {};
  const note = detail.transferNote || `SOUNDPASS ${booking.id}`;
  const account = (detail.account || BANK_ACCOUNT.account).replace(/\s/g, "");
  const bin = detail.bin || BANK_ACCOUNT.bin;

  // VietQR (Napas/EMVCo) - app ngân hàng quét được, tự điền STK + số tiền + nội dung.
  if (["Chuyển khoản", "MBBANK", "MB Bank", "MoMo"].includes(booking.paymentMethod)) {
    return buildVietQrPayload({
      bankBin: bin,
      accountNumber: account,
      amount: booking.total || 0,
      note,
      merchantName: "SOUNDPASS",
      merchantCity: "HO CHI MINH",
    });
  }
  return "";
};

// Ảnh VietQR thật từ img.vietqr.io - app ngân hàng nào cũng quét được.
export const buildVietQrImageUrl = (booking) => {
  if (!booking) return "";
  const detail = booking.paymentDetail || {};
  const note = detail.transferNote || `SOUNDPASS ${booking.id}`;
  const account = (detail.account || BANK_ACCOUNT.account).replace(/\s/g, "");
  const bin = detail.bin || BANK_ACCOUNT.bin;
  const amount = Math.round(Number(booking.total) || 0);
  const name = encodeURIComponent(detail.holder || BANK_ACCOUNT.holder);
  const addInfo = encodeURIComponent(note);
  return `https://img.vietqr.io/image/${bin}-${account}-compact2.png?amount=${amount}&addInfo=${addInfo}&accountName=${name}`;
};
