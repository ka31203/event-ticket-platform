import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Clock3, Download, LoaderCircle, MapPin, QrCode, XCircle } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { QRCodeSVG } from "qrcode.react";
import { formatLongDate, formatTime, formatVnd } from "../utils/format.js";
import { eventLocationName } from "../utils/events.js";
import { isBookingPaid } from "../utils/bookings.js";
import { useAppStore } from "../store/appStore.js";
import StatusBadge from "./StatusBadge.jsx";
import QRCodeTicket from "./QRCodeTicket.jsx";

const loadImage = (src) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = reject;
  image.src = src;
});

export const downloadTicketFile = async (booking, event) => {
  if (!isBookingPaid(booking)) return;
  const fileName = `soundpass-ve-${booking.id}.png`;
  const saveHandlePromise = typeof window.showSaveFilePicker === "function"
    ? window.showSaveFilePicker({
      suggestedName: fileName,
      types: [{ description: "Ảnh vé PNG", accept: { "image/png": [".png"] } }],
    }).catch((error) => {
      if (error.name === "AbortError") return "cancelled";
      return null;
    })
    : Promise.resolve(null);
  await document.fonts?.ready;

  const ticketCodes = booking.ticketCodes?.length ? booking.ticketCodes : [booking.qrValue].filter(Boolean);
  const qrImages = await Promise.all(ticketCodes.map(async (code) => {
    const svg = renderToStaticMarkup(<QRCodeSVG value={code} size={220} level="Q" marginSize={2} bgColor="#ffffff" fgColor="#101a26" />)
      .replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    try {
      return await loadImage(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }));

  const width = 1200;
  const qrSectionHeight = qrImages.length ? Math.ceil(qrImages.length / 3) * 300 + 100 : 0;
  const height = 690 + qrSectionHeight;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available");

  context.fillStyle = "#f5f2eb";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#142130";
  context.beginPath();
  roundedRect(context, 36, 36, width - 72, height - 72, 30);
  context.fill();

  const headerGradient = context.createLinearGradient(40, 40, width - 40, 350);
  headerGradient.addColorStop(0, "#101a26");
  headerGradient.addColorStop(1, "#263b4d");
  context.fillStyle = headerGradient;
  context.beginPath();
  roundedRect(context, 40, 40, width - 80, 330, 26);
  context.fill();
  context.fillStyle = "#e87555";
  context.fillRect(40, 40, 9, 330);
  context.fillStyle = "#f29a78";
  context.font = '700 22px "DM Sans", Arial, sans-serif';
  context.letterSpacing = "5px";
  context.fillText("SOUNDPASS  /  LIVE MUSIC", 92, 105);
  context.letterSpacing = "0px";
  context.fillStyle = "#ffffff";
  context.font = '800 50px "Manrope", Arial, sans-serif';
  const eventName = event.name || "Sự kiện âm nhạc";
  const titleLines = wrapCanvasText(context, eventName, 870, 2);
  titleLines.forEach((line, index) => context.fillText(line, 92, 185 + index * 62));

  context.fillStyle = "rgba(255,255,255,.68)";
  context.font = '500 24px "DM Sans", Arial, sans-serif';
  context.fillText(`${formatLongDate(event.date)}  ·  ${formatTime(event.time)}`, 94, 315);
  context.fillStyle = "#f29a78";
  context.beginPath();
  roundedRect(context, width - 302, 77, 202, 49, 24);
  context.fill();
  context.fillStyle = "#182430";
  context.font = '700 18px "DM Sans", Arial, sans-serif';
  context.textAlign = "center";
  context.fillText("ĐÃ THANH TOÁN", width - 201, 108);
  context.textAlign = "left";

  context.fillStyle = "#fffdf9";
  context.fillRect(40, 370, width - 80, 280);
  context.fillStyle = "#667078";
  context.font = '700 16px "DM Sans", Arial, sans-serif';
  context.letterSpacing = "2px";
  context.fillText("THÔNG TIN ĐẶT VÉ", 92, 425);
  context.letterSpacing = "0px";
  drawTicketDetail(context, "ĐỊA ĐIỂM", `${event.venue || ""}${eventLocationName(event) ? `, ${eventLocationName(event)}` : ""}`, 92, 480, 760);
  drawTicketDetail(context, booking.seats?.length ? "VỊ TRÍ GHẾ" : "KHU VỰC / SỐ LƯỢNG", booking.seats?.length ? booking.seats.join(", ") : `${booking.zoneName || "Vé thường"} · ${booking.quantity || 1} vé`, 92, 558, 760);
  context.fillStyle = "#7d858a";
  context.font = '500 16px "DM Sans", Arial, sans-serif';
  context.fillText(`MÃ ĐƠN  ${booking.id}`, 92, 615);
  context.textAlign = "right";
  context.fillStyle = "#72797d";
  context.font = '500 17px "DM Sans", Arial, sans-serif';
  context.fillText("TỔNG THANH TOÁN", width - 94, 480);
  context.fillStyle = "#192733";
  context.font = '800 32px "Manrope", Arial, sans-serif';
  context.fillText(formatVnd(booking.total), width - 94, 525);
  context.textAlign = "left";

  if (qrImages.length) {
    context.fillStyle = "#f5f2eb";
    context.fillRect(40, 650, width - 80, height - 690);
    context.fillStyle = "#26333d";
    context.font = '700 19px "DM Sans", Arial, sans-serif';
    context.fillText("MÃ QR VÀO CỔNG", 92, 697);
    context.fillStyle = "#81878a";
    context.font = '400 15px "DM Sans", Arial, sans-serif';
    context.fillText("Mỗi mã chỉ sử dụng một lần. Giữ kín mã vé của bạn.", 92, 724);
    qrImages.forEach((image, index) => {
      const column = index % 3;
      const row = Math.floor(index / 3);
      const x = 92 + column * 330;
      const y = 754 + row * 300;
      context.fillStyle = "#ffffff";
      context.beginPath();
      roundedRect(context, x, y, 280, 270, 18);
      context.fill();
      context.fillStyle = "#737b80";
      context.font = '700 14px "DM Sans", Arial, sans-serif';
      context.textAlign = "center";
      context.fillText(`VÉ ${index + 1} / ${qrImages.length}`, x + 140, y + 29);
      context.drawImage(image, x + 58, y + 38, 164, 164);
      context.fillStyle = "#737b80";
      context.font = '500 12px "DM Sans", Arial, sans-serif';
      context.fillText(booking.ticketCodes?.[index] || booking.id, x + 140, y + 235, 250);
      context.textAlign = "left";
    });
  } else {
    context.fillStyle = "#f7e8df";
    context.font = '600 16px "DM Sans", Arial, sans-serif';
    context.fillText("Mã QR chưa được cấp cho đơn vé này.", 92, 700);
  }

  const dataUrl = canvas.toDataURL("image/png");
  if (!dataUrl.startsWith("data:image/png;base64,")) throw new Error("Trình duyệt không mã hóa canvas thành PNG");
  const binary = atob(dataUrl.slice("data:image/png;base64,".length));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const blob = new Blob([bytes], { type: "image/png" });
  if (blob.size < 1000) throw new Error(`PNG rỗng hoặc không hợp lệ (${blob.size} byte)`);
  const signature = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
  if (signature.join(",") !== "137,80,78,71,13,10,26,10") throw new Error("Dữ liệu ảnh không có chữ ký PNG hợp lệ");
  const saveHandle = await saveHandlePromise;
  if (saveHandle === "cancelled") return;
  if (saveHandle) {
    const writable = await saveHandle.createWritable();
    await writable.write(blob);
    await writable.close();
    return;
  }

  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = fileName;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
};

function wrapCanvasText(context, text, maxWidth, maxLines = 2) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  words.forEach((word) => {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = candidate;
  });
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last && context.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last.trimEnd()}…`;
  }
  return lines;
}

function roundedRect(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function drawTicketDetail(context, label, value, x, y, maxWidth) {
  context.fillStyle = "#899095";
  context.font = '700 13px "DM Sans", Arial, sans-serif';
  context.fillText(label, x, y);
  context.fillStyle = "#26333d";
  context.font = '600 20px "DM Sans", Arial, sans-serif';
  const lines = wrapCanvasText(context, value || "—", maxWidth, 1);
  context.fillText(lines[0] || "—", x, y + 29);
}

function Info({ label, value, mono = false }) {
  return <div className="booking-info"><p>{label}</p><strong className={mono ? "font-mono" : ""}>{value || "—"}</strong></div>;
}

export default function BookingCard({ booking, event, onCancel, initialShowQr = false, highlighted = false, index = 0 }) {
  const [showQr, setShowQr] = useState(initialShowQr);
  const [downloading, setDownloading] = useState(false);
  const pushToast = useAppStore((state) => state.pushToast);
  useEffect(() => {
    if (highlighted) document.getElementById(`ticket-order-${booking.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [booking.id, highlighted]);
  if (!event) return null;

  const eventDate = new Date(`${event.date}T${event.time || "00:00"}:00`);
  const paid = isBookingPaid(booking);
  const ticketCodes = booking.ticketCodes || [booking.qrValue].filter(Boolean);
  const canCancel = ["pending", "confirmed"].includes(booking.status) && eventDate.getTime() - Date.now() > 48 * 60 * 60 * 1000;
  const isPast = eventDate < new Date() || booking.status === "used";
  const DownloadIcon = downloading ? LoaderCircle : Download;
  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadTicketFile(booking, event);
    } catch (error) {
      if (error?.name !== "AbortError") {
        pushToast({ type: "error", title: "Chưa tải được ảnh vé", message: `Hãy thử lại. Chi tiết: ${error?.message || "trình duyệt không thể tạo PNG"}` });
      }
    } finally {
      setDownloading(false);
    }
  };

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
        {paid ? <><button type="button" onClick={() => setShowQr((value) => !value)} className={`btn btn-sm ${showQr ? "btn-dark" : "btn-primary"}`}><QrCode size={15} />{showQr ? "Ẩn mã vé" : "Mở mã vé"}</button><button type="button" onClick={handleDownload} disabled={downloading} className="btn btn-secondary btn-sm"><DownloadIcon size={15} className={downloading ? "animate-spin" : ""} />{downloading ? "Đang tạo ảnh…" : "Tải vé dạng ảnh"}</button></> : <Link to={`/payment/pending?booking=${booking.id}`} className="btn btn-primary btn-sm"><Clock3 size={15} />Hoàn tất thanh toán</Link>}
        <Link to={`/events/${event.id}`} className="booking-card__details-link">Chi tiết sự kiện <ArrowUpRight size={14} /></Link>
        {canCancel && onCancel && <button type="button" onClick={() => onCancel(booking)} className="booking-card__cancel"><XCircle size={15} />Hủy vé</button>}
        {isPast && booking.status === "used" && <span className="booking-card__used">Vé đã sử dụng</span>}
      </div>
    </article>
  );
}
