import { create } from "zustand";
import { initialBookings } from "../data/bookings.js";
import { buildQrValue, isBookingPaid, PAYMENT_PAID } from "../utils/bookings.js";
import { useAuthStore } from "./authStore.js";

const readLocal = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const writeLocal = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage (chế độ riêng tư).
  }
};

let toastId = 0;

// Store dùng chung cho dữ liệu nhỏ: khu vực đang chọn, hồ sơ demo, vé và toast.
export const useAppStore = create((set, get) => ({
  locationId: localStorage.getItem("sp-location") || "hcm",
  setLocation: (locationId) => {
    localStorage.setItem("sp-location", locationId);
    set({ locationId });
  },

  user: localStorage.getItem("event-platform-token") ? readLocal("sp-user", null) : null,
  updateUser: (patch) =>
    set((state) => {
      const user = { ...state.user, ...patch };
      writeLocal("sp-user", user);
      return { user };
    }),
  signOut: () => {
    writeLocal("sp-user", null);
    writeLocal("sp-bookings", []);
    useAuthStore.getState().logout();
    set({ user: null, bookings: [] });
  },

  bookings: localStorage.getItem("event-platform-token") ? readLocal("sp-bookings", []) : [],
  addBooking: (booking) =>
    set((state) => {
      const existing = state.bookings.find((item) => item.id === booking.id);
      if (existing && JSON.stringify(existing) === JSON.stringify(booking)) return state;
      const bookings = [booking, ...state.bookings.filter((item) => item.id !== booking.id)];
      writeLocal("sp-bookings", bookings);
      return { bookings };
    }),
  cancelBooking: (id) =>
    set((state) => {
      const bookings = state.bookings.map((booking) =>
        booking.id === id ? { ...booking, status: "cancelled" } : booking,
      );
      writeLocal("sp-bookings", bookings);
      return { bookings };
    }),
  // Chỉ được gọi sau khi cổng thanh toán xác nhận tiền về.
  markBookingPaid: (id) =>
    set((state) => {
      const bookings = state.bookings.map((booking) => {
        if (booking.id !== id || booking.status === "cancelled" || isBookingPaid(booking)) return booking;
        return {
          ...booking,
          status: "confirmed",
          paymentStatus: PAYMENT_PAID,
          paidAt: new Date().toISOString(),
          qrValue: buildQrValue(booking),
        };
      });
      writeLocal("sp-bookings", bookings);
      return { bookings };
    }),

  toasts: [],
  pushToast: (toast) => {
    const id = ++toastId;
    set((state) => ({ toasts: [...state.toasts, { id, ...toast }] }));
    setTimeout(() => get().removeToast(id), toast.duration || 3800);
  },
  removeToast: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
}));
