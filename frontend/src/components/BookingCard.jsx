import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Clock3, Download, MapPin, QrCode, XCircle } from "lucide-react";
import { formatLongDate, formatTime, formatVnd } from "../utils/format.js";
import { eventLocationName } from "../utils/events.js";
import { isBookingPaid } from "../utils/bookings.js";
import StatusBadge from "./StatusBadge.jsx";
import QRCodeTicket from "./QRCodeTicket.jsx";

export const downloadTicketFile = (booking, event) => {
  if (!isBookingPaid(booking)) return;
  const content = [
    "SOUNDPASS — VÉ ĐIỆN TỬ", "--------------------------------",
    `Mã đặt vé: ${booking.id}`, `Sự kiện: ${event.name}`,
    `Thời gian: ${formatTime(event.time)} · ${formatLongDate(event.date)}`,
    `Địa điểm: ${event.venue}, ${eventLocationName(event)}`, `Khu vực: ${booking.zoneName}`,
    booking.seats?.length > 0 ? `Ghế: ${booking.seats.join(", ")}` : `Số lượng: ${booking.quantity} vé`,
    `Tổng tiền: ${formatVnd(booking.total)}`, `Phương thức: ${booking.paymentMethod}`, "",
    "Xuất trình mã QR trong ứng dụng khi soát vé.", "Mỗi mã chỉ sử dụng một lần.",
  ].join("\n");
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `soundpass-${booking.id}.txt`;
  link.click();
  URL.revokeObjectURL(url);
};

function Info({ label, value, mono = false }) {
  return <div className="booking-info"><p>{label}</p><strong className={mono ? "font-mono" : ""}>{value || "—"}</strong></div>;
}

export default function BookingCard({ booking, event, onCancel, initialShowQr = false, highlighted = false, index = 0 }) {
  const [showQr, setShowQr] = useState(initialShowQr);
  useEffect(() => {
    if (highlighted) document.getElementById(`ticket-order-${booking.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [booking.id, highlighted]);
  if (!event) return null;

  const eventDate = new Date(`${event.date}T${event.time || "00:00"}:00`);
  const paid = isBookingPaid(booking);
  const ticketCodes = booking.ticketCodes || [booking.qrValue].filter(Boolean);
  const canCancel = ["pending", "confirmed"].includes(booking.status) && eventDate.getTime() - Date.now() > 48 * 60 * 60 * 1000;
  const isPast = eventDate < new Date() || booking.status === "used";

  return (
    <article id={`ticket-order-${booking.id}`} style={{ "--card-index": index }} className={`booking-card card scroll-mt-24 overflow-hidden ${highlighted ? "booking-card--highlighted" : ""}`}>
      <div className="booking-card__main">
        <div className="booking-card__poster"><img src={event.image} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} /><span className="booking-card__poster-shade" /><span className="booking-card__poster-label">SOUNDPASS</span></div>
        <div className="booking-card__details">
          <div className="booking-card__topline"><span className="booking-card__order">ĐƠN <b>{booking.id}</b></span><StatusBadge status={booking.status} /></div>
          <h3>{event.name}</h3>
          <p className="booking-card__date">{formatLongDate(event.date)} <span>·</span> {formatTime(event.time)}</p>
          <p className="booking-card__venue"><MapPin size={15} />{event.venue}, {eventLocationName(event)}</p>
        </div>
        <div className="booking-card__price"><span>Tổng thanh toán</span><strong>{formatVnd(booking.total)}</strong></div>
      </div>

      <div className="booking-card__info">
        <Info label="Khu vực" value={booking.zoneName} />
        <Info label={booking.seats?.length > 0 ? "Vị trí ghế" : "Số lượng"} value={booking.seats?.length > 0 ? booking.seats.join(", ") : `${booking.quantity || 1} vé`} />
        <Info label="Mã đơn" value={booking.id} mono />
      </div>

      {paid && showQr && <div className="booking-card__qr-panel"><div className="booking-card__qr-copy"><span className="booking-card__qr-icon"><QrCode size={19} /></span><div><strong>Mã vé điện tử</strong><p>Mở mã QR khi đến cổng. Mỗi mã chỉ được sử dụng một lần.</p></div></div><div className="booking-card__qr-grid">{ticketCodes.map((code, index) => <div key={code} className="booking-card__qr"><span>VÉ {index + 1} / {ticketCodes.length}</span><QRCodeTicket value={code} size={144} /><code>{code}</code></div>)}</div></div>}

      <div className="booking-card__actions">
        {paid ? <><button type="button" onClick={() => setShowQr((value) => !value)} className={`btn btn-sm ${showQr ? "btn-dark" : "btn-primary"}`}><QrCode size={15} />{showQr ? "Ẩn mã vé" : "Mở mã vé"}</button><button type="button" onClick={() => downloadTicketFile(booking, event)} className="btn btn-secondary btn-sm"><Download size={15} />Tải thông tin vé</button></> : <Link to={`/payment/pending?booking=${booking.id}`} className="btn btn-primary btn-sm"><Clock3 size={15} />Hoàn tất thanh toán</Link>}
        <Link to={`/events/${event.id}`} className="booking-card__details-link">Chi tiết sự kiện <ArrowUpRight size={14} /></Link>
        {canCancel && onCancel && <button type="button" onClick={() => onCancel(booking)} className="booking-card__cancel"><XCircle size={15} />Hủy vé</button>}
        {isPast && booking.status === "used" && <span className="booking-card__used">Vé đã sử dụng</span>}
      </div>
    </article>
  );
}
