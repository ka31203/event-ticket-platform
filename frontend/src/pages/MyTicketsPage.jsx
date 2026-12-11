import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, CalendarClock, CalendarDays, History, Ticket, XCircle } from "lucide-react";
import { getEventById } from "../data/events.js";
import { useAppStore } from "../store/appStore.js";
import BookingCard from "../components/BookingCard.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Modal from "../components/Modal.jsx";
import { api } from "../services/api.js";
import { useAuthStore } from "../store/authStore.js";
import { formatVnd } from "../utils/format.js";

const tabs = [
  { id: "upcoming", label: "Sắp diễn ra", icon: CalendarDays },
  { id: "past", label: "Đã qua", icon: History },
  { id: "cancelled", label: "Đã hủy", icon: XCircle },
];

export default function MyTicketsPage() {
  const [params] = useSearchParams();
  const requestedOrder = params.get("order");
  const openRequestedQr = params.get("showQr") === "1";
  const bookings = useAppStore((state) => state.bookings);
  const cancelBooking = useAppStore((state) => state.cancelBooking);
  const pushToast = useAppStore((state) => state.pushToast);
  const addBooking = useAppStore((state) => state.addBooking);
  const token = useAuthStore((state) => state.token);
  const [tab, setTab] = useState("upcoming");
  const [bookingToCancel, setBookingToCancel] = useState(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    api.get("/orders").then((response) => {
      if (!active) return;
      const remoteBookings = response.data?.data || response.data || [];
      const localById = new Map(useAppStore.getState().bookings.map((item) => [item.id, item]));
      remoteBookings.forEach((booking) => {
        const local = localById.get(booking.id);
        if (!local || !local.ticketCodes?.length) addBooking(booking);
      });
    }).catch(() => {});
    return () => { active = false; };
  }, [token, addBooking]);

  useEffect(() => {
    if (!requestedOrder) return;
    const booking = bookings.find((item) => item.id === requestedOrder);
    if (!booking) return;
    const event = booking.event || getEventById(booking.eventId);
    if (!event) return;
    const isPast = new Date(`${event.date}T${event.time || "00:00"}:00`).getTime() < Date.now() || booking.status === "used";
    setTab(booking.status === "cancelled" ? "cancelled" : isPast ? "past" : "upcoming");
  }, [bookings, requestedOrder]);

  const groups = useMemo(() => {
    const result = { upcoming: [], past: [], cancelled: [] };
    const now = Date.now();
    bookings.forEach((booking) => {
      const event = booking.event || getEventById(booking.eventId);
      if (!event) return;
      const item = { booking, event };
      if (booking.status === "cancelled") result.cancelled.push(item);
      else if (new Date(`${event.date}T${event.time || "00:00"}:00`).getTime() < now || booking.status === "used") result.past.push(item);
      else result.upcoming.push(item);
    });
    result.upcoming.sort((a, b) => new Date(a.event.date) - new Date(b.event.date));
    result.past.sort((a, b) => new Date(b.event.date) - new Date(a.event.date));
    return result;
  }, [bookings]);

  const confirmCancel = () => {
    if (!bookingToCancel) return;
    cancelBooking(bookingToCancel.id);
    pushToast({ type: "success", title: "Đã hủy vé", message: `Đơn ${bookingToCancel.id} đã được hủy. Phí hủy 20% sẽ được hoàn trong 3–5 ngày làm việc.` });
    setBookingToCancel(null);
    setTab("cancelled");
  };

  const current = groups[tab];
  const totalTickets = bookings.reduce((sum, booking) => sum + (booking.quantity || booking.seats?.length || 1), 0);

  return (
    <div className="my-tickets-page">
      <div className="container-page py-8 sm:py-12">
        <section className="tickets-hero animate-in">
          <div className="tickets-hero__content">
            <p className="tickets-eyebrow"><span className="tickets-eyebrow__dot" /> Không gian của bạn</p>
            <h1>Vé của tôi<span>.</span></h1>
            <p className="tickets-hero__description">Mọi đêm nhạc bạn mong chờ, gói gọn trong một nơi.</p>
            <Link to="/events" className="tickets-explore-link">Khám phá sự kiện <ArrowRight size={16} /></Link>
          </div>
          <div className="tickets-hero__art" aria-hidden="true">
            <span className="tickets-orbit tickets-orbit--one" /><span className="tickets-orbit tickets-orbit--two" />
            <span className="tickets-hero__ticket"><Ticket size={42} strokeWidth={1.4} /></span>
            <span className="tickets-hero__spark tickets-hero__spark--one">✦</span><span className="tickets-hero__spark tickets-hero__spark--two">✧</span>
          </div>
          <div className="tickets-hero__stats"><div><strong>{bookings.length}</strong><span>đơn đặt vé</span></div><i /><div><strong>{totalTickets}</strong><span>tấm vé của bạn</span></div></div>
        </section>

        <section className="tickets-list-section">
          <div className="tickets-section-heading"><div><p className="tickets-section-kicker">Bộ sưu tập</p><h2>Hành trình âm nhạc</h2></div><span className="tickets-current-count">{current.length} {current.length === 1 ? "đơn" : "đơn đặt vé"}</span></div>
          <div className="tickets-tabs" role="tablist" aria-label="Lọc vé theo trạng thái">
            {tabs.map((item) => { const Icon = item.icon; const active = tab === item.id; return (
              <button key={item.id} type="button" role="tab" aria-selected={active} onClick={() => setTab(item.id)} className={`tickets-tab ${active ? "is-active" : ""}`}>
                <Icon size={17} strokeWidth={1.8} /><span>{item.label}</span><b>{groups[item.id].length}</b>
              </button>
            ); })}
          </div>
          {current.length === 0 ? (
            <div className="tickets-empty-wrap"><EmptyState icon={tab === "upcoming" ? Ticket : CalendarClock} title={tab === "upcoming" ? "Chưa có vé nào sắp diễn ra" : tab === "past" ? "Chưa có vé đã sử dụng" : "Không có vé nào bị hủy"} description={tab === "upcoming" ? "Một đêm nhạc đáng nhớ đang chờ bạn. Chọn sự kiện yêu thích và vé sẽ xuất hiện tại đây." : "Các vé thuộc mục này sẽ được lưu lại tại đây."} actionLabel={tab === "upcoming" ? "Khám phá sự kiện" : undefined} actionTo={tab === "upcoming" ? "/events" : undefined} /></div>
          ) : (
            <div className="tickets-list animate-in" key={tab}>{current.map(({ booking, event }, index) => <BookingCard key={booking.id} booking={booking} event={event} onCancel={setBookingToCancel} initialShowQr={openRequestedQr && booking.id === requestedOrder} highlighted={booking.id === requestedOrder} index={index} />)}</div>
          )}
        </section>

        <aside className="tickets-policy"><span className="tickets-policy__icon"><CalendarClock size={18} /></span><div><strong>Thông tin hủy vé</strong><p>Bạn có thể hủy trước giờ diễn ít nhất 48 tiếng. Phí hủy là 20%; tiền hoàn sẽ được xử lý trong 3–5 ngày làm việc.</p></div><ArrowRight className="tickets-policy__arrow" size={17} /></aside>
      </div>

      <Modal open={Boolean(bookingToCancel)} title="Hủy đơn đặt vé?" description="Hành động này không thể hoàn tác." onClose={() => setBookingToCancel(null)} footer={<><button type="button" className="btn btn-secondary btn-sm" onClick={() => setBookingToCancel(null)}>Giữ vé</button><button type="button" className="btn btn-primary btn-sm" onClick={confirmCancel}>Xác nhận hủy</button></>}>
        {bookingToCancel && <div className="space-y-3 text-[13px]"><p className="text-muted">Đơn <strong className="font-mono text-ink-900">{bookingToCancel.id}</strong> sẽ bị hủy. Bạn sẽ được hoàn lại 80% giá trị vé sau khi trừ phí hủy.</p><div className="flex justify-between rounded-md bg-danger-soft px-3 py-2.5"><span className="text-danger">Phí hủy (20%)</span><span className="font-semibold text-danger">{formatVnd(Math.round((Number(bookingToCancel.total) || 0) * 0.2))}</span></div><p className="text-[12px] text-muted-2">Nếu chỉ cần đổi thông tin người nhận, vui lòng liên hệ ban tổ chức trước khi hủy vé.</p></div>}
      </Modal>
    </div>
  );
}
