import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, Clock3, ExternalLink, MapPin, Share2, Star, Ticket, UserRound } from "lucide-react";
import { catalogApi } from "../services/catalogApi.js";
import { minTicketPrice, remainingTickets } from "../utils/events.js";
import { formatLongDate, formatTime, formatVnd } from "../utils/format.js";
import { useAppStore } from "../store/appStore.js";
import EventGrid from "../components/EventGrid.jsx";
import EmptyState from "../components/EmptyState.jsx";
import TicketTypeCard from "../components/TicketTypeCard.jsx";
import SectionHeader from "../components/SectionHeader.jsx";

function Cover({ event }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative h-48 w-full overflow-hidden bg-ink-900 sm:h-64 lg:h-80" style={{ backgroundColor: event.tone || "#1f3040" }}>
      <div className="absolute inset-0 bg-gradient-to-t from-ink-950/85 via-ink-950/10 to-transparent" />
      {!failed && event.image && <img src={event.image} alt="" onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />}
    </div>
  );
}

function MapPanel({ event }) {
  const lat = 10.7769; const lng = 106.7009; const span = 0.012;
  const bbox = `${lng - span},${lat - span * 0.65},${lng + span},${lat + span * 0.65}`;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
  return (
    <div>
      <div className="h-64 overflow-hidden rounded-lg border border-line bg-paper-2"><iframe title={`Bản đồ ${event.venue}`} src={src} className="h-full w-full" loading="lazy" referrerPolicy="no-referrer-when-downgrade" /></div>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-[13px] font-semibold text-ink-900">{event.venue}</p><p className="mt-0.5 text-[12px] text-muted">{event.address}</p></div>
        <a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">Mở bản đồ lớn<ExternalLink size={13} /></a>
      </div>
    </div>
  );
}

export default function EventDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const pushToast = useAppStore((state) => state.pushToast);
  const [event, setEvent] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true); setNotFound(false);
    Promise.all([catalogApi.getEvent(id), catalogApi.listEvents().catch(() => [])])
      .then(([ev, all]) => { if (!active) return; setEvent(ev); setRelated((all || []).filter((i) => i.id !== ev.id).slice(0, 3)); })
      .catch(() => { if (active) setNotFound(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  if (loading) return <div className="container-page py-12 text-[13px] text-muted">Đang tải sự kiện...</div>;
  if (notFound || !event) {
    return <div className="container-page py-12"><EmptyState icon={Ticket} title="Không tìm thấy sự kiện" description="Sự kiện có thể đã bị xóa hoặc đường dẫn không đúng." actionLabel="Về danh sách sự kiện" actionTo="/events" /></div>;
  }

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: event.name, text: `Xem ${event.name} trên Soundpass`, url: window.location.href });
      else { await navigator.clipboard.writeText(window.location.href); pushToast({ type: "success", title: "Đã sao chép liên kết", message: "Bạn có thể dán vào tin nhắn để mời bạn bè." }); }
    } catch {}
  };

  return (
    <>
      <div className="relative">
        <Cover event={event} />
        <div className="absolute inset-x-0 bottom-0">
          <div className="container-page pb-5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-white/70"><Link to="/events" className="inline-flex items-center gap-1 hover:text-white"><ArrowLeft size={12} /> Sự kiện</Link><span>/</span><span>{event.artist || "Sự kiện"}</span></div>
            <h1 className="mt-2 max-w-3xl font-display text-[26px] font-extrabold text-white sm:text-[36px]">{event.name}</h1>
            <p className="mt-1.5 text-[13px] text-white/75 sm:text-sm">{event.artist}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2"><span className="badge badge-accent bg-white/95 text-accent-dark">{event.category || "Âm nhạc"}</span><span className="badge bg-white/15 text-white"><Star size={11} fill="currentColor" /> {event.rating || 4.8}</span></div>
          </div>
        </div>
      </div>

      <div className="container-page py-8 sm:py-10">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <div className="min-w-0">
            <section>
              <h2 className="text-lg font-bold text-ink-900">Về sự kiện</h2>
              <div className="mt-3 space-y-3 text-[14px] leading-7 text-ink-700">{(event.description || []).map((paragraph, i) => <p key={i}>{paragraph}</p>)}</div>
            </section>
            <hr className="divider my-7" />
            <section>
              <div className="flex items-end justify-between gap-3"><div><h2 className="text-lg font-bold text-ink-900">Vé và khu vực</h2><p className="mt-1 text-[12px] text-muted">Giá chưa gồm phí dịch vụ 2%. Còn {remainingTickets(event)} vé.</p></div></div>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {(event.ticketTypes || []).map((type) => (<TicketTypeCard key={type.id} type={type} image={type.image || event.image} onSelect={() => navigate(`/events/${event.id}/select?ticket=${encodeURIComponent(type.id)}`)} ctaLabel="Chọn vé này" />))}
              </div>
              {event.seating?.type === "seated" && <p className="mt-2 text-[12px] text-muted">Bạn sẽ chọn ghế cụ thể trên sơ đồ ở bước tiếp theo.</p>}
            </section>
            <hr className="divider my-7" />
            <section><h2 className="text-lg font-bold text-ink-900">Địa điểm</h2><div className="mt-3"><MapPanel event={event} /></div></section>
            <hr className="divider my-7" />
            <section>
              <h2 className="text-lg font-bold text-ink-900">Ban tổ chức</h2>
              <div className="card mt-3 flex flex-wrap items-start gap-4 p-4"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-ink-900 text-white"><UserRound size={18} /></span><div className="min-w-0 flex-1"><p className="text-[14px] font-bold text-ink-900">{event.organizer?.name || "SoundPass"}</p><p className="mt-1 text-[12px] leading-5 text-muted">{event.organizer?.description || "Thông tin đang cập nhật."}</p></div></div>
            </section>
            <div className="mt-6 flex flex-wrap gap-2"><button type="button" onClick={share} className="btn btn-secondary btn-sm"><Share2 size={14} /> Chia sẻ</button><Link to="/chatbot" className="btn btn-ghost btn-sm">Hỏi trợ lý về sự kiện này</Link></div>
          </div>

          <aside className="lg:sticky lg:top-20">
            <div className="card overflow-hidden">
              <div className="border-b border-line bg-ink-900 p-4 text-white">
                <p className="text-[11px] font-medium uppercase tracking-wide text-white/50">Giá vé từ</p>
                <p className="mt-0.5 font-display text-2xl font-extrabold">{formatVnd(minTicketPrice(event))}</p>
                <p className="mt-1 text-[11px] text-white/55">Đến {formatVnd(event.priceTo || event.priceFrom || minTicketPrice(event))}</p>
              </div>
              <div className="p-4">
                <ul className="space-y-3 text-[13px]">
                  <li className="flex gap-2.5"><CalendarDays size={16} className="mt-0.5 shrink-0 text-accent" /><span><span className="block font-semibold text-ink-900">{formatLongDate(event.date)}</span><span className="text-muted">Bắt đầu {formatTime(event.time)}</span></span></li>
                  <li className="flex gap-2.5"><Clock3 size={16} className="mt-0.5 shrink-0 text-accent" /><span><span className="block font-semibold text-ink-900">{formatTime(event.time)} – {formatTime(event.endTime)}</span><span className="text-muted">Thời gian dự kiến</span></span></li>
                  <li className="flex gap-2.5"><MapPin size={16} className="mt-0.5 shrink-0 text-accent" /><span><span className="block font-semibold text-ink-900">{event.venue}</span><span className="text-muted">{event.address}</span></span></li>
                </ul>
                <button type="button" onClick={() => navigate(`/events/${event.id}/select`)} className="btn btn-primary btn-block btn-lg mt-5"><Ticket size={17} />Chọn vé</button>
                <p className="mt-2 text-center text-[11px] leading-4 text-muted">Chỗ được giữ 10 phút sau khi bạn bấm tiếp tục.</p>
              </div>
            </div>
          </aside>
        </div>

        {related.length > 0 && (
          <div className="mt-14 border-t border-line pt-8">
            <SectionHeader eyebrow="Có thể bạn thích" title="Sự kiện khác" actionLabel="Xem thêm" actionTo="/events" />
            <EventGrid events={related} />
          </div>
        )}
      </div>
    </>
  );
}
