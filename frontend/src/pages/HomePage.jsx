import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Bot, CalendarDays, MapPin, Music2, QrCode, Search, Sparkles, Ticket } from "lucide-react";
import { catalogApi } from "../services/catalogApi.js";
import { useAppStore } from "../store/appStore.js";
import { useMockLoad } from "../hooks/useMockLoad.js";
import EventGrid from "../components/EventGrid.jsx";
import SectionHeader from "../components/SectionHeader.jsx";
import SearchBar from "../components/SearchBar.jsx";
import LocationSelector from "../components/LocationSelector.jsx";
import { CompactEventCard } from "../components/EventCard.jsx";

const quickSearches = ["Soundwave", "Indie", "Acoustic", "EDM"];

export default function HomePage() {
  const navigate = useNavigate();
  const locationId = useAppStore((state) => state.locationId);
  const [query, setQuery] = useState("");
  const [events, setEvents] = useState([]);
  const [locations, setLocations] = useState([]);
  const [categories, setCategories] = useState([]);
  const loading = useMockLoad(350, [locationId, events.length]);

  useEffect(() => {
    Promise.all([catalogApi.listEvents(), catalogApi.listRegions(), catalogApi.listCategories()])
      .then(([evs, regs, cats]) => { setEvents(evs); setLocations(regs); setCategories(cats); })
      .catch(() => {});
  }, []);

  const currentLocation = locations.find((location) => location.id === locationId) || locations[0] || { name: "Vi?t Nam", shortName: "khu v?c" };
  const upcoming = events.filter((event) => event.status !== "ended").sort((a, b) => new Date(a.date) - new Date(b.date));
  const nearYou = upcoming.filter((event) => event.locationId === locationId).slice(0, 6);
  const fallbackNear = nearYou.length > 0 ? nearYou : upcoming.slice(0, 6);
  const featured = upcoming.filter((event) => event.featured).slice(0, 3);
  const heroPicks = upcoming.filter((event) => event.locationId === locationId).slice(0, 2);

  const runSearch = (value) => { const keyword = (value || "").trim(); navigate(keyword ? `/events?q=${encodeURIComponent(keyword)}` : "/events"); };

  return (
    <>
      <section className="bg-ink-950 text-white">
        <div className="container-page grid gap-10 py-12 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:py-16">
          <div>
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-accent"><span className="h-px w-6 bg-accent" />Soundpass ? ??t v? ?m nh?c</p>
            <h1 className="mt-3 max-w-xl font-display text-[32px] font-extrabold leading-[1.12] sm:text-[42px]">T?m ??m nh?c g?n b?n, gi? ch? trong v?i ph?t.</h1>
            <p className="mt-4 max-w-xl text-[14px] leading-7 text-white/65">S? ki?n theo th?nh ph?, th? lo?i v? m?c gi?. Ch?n gh? ho?c v? ??ng, thanh to?n xong l? c? m? QR.</p>
            <div className="mt-7 max-w-2xl">
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="min-w-0 flex-1"><SearchBar value={query} onChange={setQuery} onSubmit={runSearch} large /></div>
                <div className="sm:w-56"><LocationSelector variant="dark" full /></div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-white/45"><span>T?m nhanh:</span>{quickSearches.map((item) => (<button key={item} type="button" onClick={() => runSearch(item)} className="rounded-md border border-white/15 px-2 py-0.5 text-white/70 hover:border-white/35 hover:text-white">{item}</button>))}</div>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 pt-5 text-[12px] text-white/55">
              <span><strong className="text-white">{events.length}</strong> s? ki?n</span>
              <span><strong className="text-white">{locations.length}</strong> th?nh ph?</span>
              <span><strong className="text-white">{Math.max(0, categories.length - 1)}</strong> th? lo?i ?m nh?c</span>
              <span>Ph? d?ch v? ch? 2%</span>
            </div>
          </div>

          <aside className="card border-white/10 bg-white p-4 text-ink-900 shadow-none">
            <div className="flex items-start justify-between gap-3">
              <div><p className="text-[11px] font-semibold uppercase tracking-wide text-muted-2">?ang di?n ra t?i</p><p className="mt-0.5 flex items-center gap-1.5 text-[15px] font-bold"><MapPin size={15} className="text-accent" />{currentLocation.name}</p></div>
              <span className="badge badge-accent">{(heroPicks.length || fallbackNear.length)} s? ki?n</span>
            </div>
            <div className="mt-3 space-y-2">{(heroPicks.length > 0 ? heroPicks : upcoming.slice(0, 2)).map((event) => (<CompactEventCard key={event.id} event={event} />))}</div>
            <Link to="/events" className="mt-3 flex items-center justify-between rounded-md bg-paper px-3 py-2.5 text-[13px] font-semibold text-ink-900 hover:bg-paper-2">Xem t?t c? s? ki?n t?i {currentLocation.shortName || currentLocation.name}<ArrowRight size={15} /></Link>
          </aside>
        </div>
      </section>

      <section className="section">
        <div className="container-page">
          <SectionHeader eyebrow="Theo khu v?c" title={`S?p di?n ra t?i ${currentLocation.name}`} description="S? ki?n ???c c?p nh?t theo d? li?u th?t t? h? th?ng." actionLabel="Xem t?t c?" actionTo="/events" />
          <EventGrid events={fallbackNear} loading={loading} skeletonCount={3} />
        </div>
      </section>

      <section className="border-y border-line bg-white section">
        <div className="container-page">
          <SectionHeader eyebrow="Kh?m ph?" title="Ch?n theo th? lo?i b?n th?ch" description="T? ??m acoustic trong ph?ng tr? ??n festival ngo?i tr?i." actionLabel="T?t c? s? ki?n" actionTo="/events" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {categories.filter((category) => category.id !== "all").map((category, index) => (
              <Link key={category.id} to={`/events?category=${category.id}`} className={`group flex min-h-[112px] flex-col justify-between rounded-xl border p-4 transition hover:border-[#cfc8ba] ${index === 0 ? "bg-ink-900 text-white border-ink-900" : "card"}`}>
                <div className="flex items-start justify-between gap-2"><span className={`grid h-8 w-8 place-items-center rounded-md ${index === 0 ? "bg-white/10 text-accent" : "bg-accent-soft text-accent-dark"}`}><Music2 size={16} /></span><ArrowRight size={15} className={index === 0 ? "text-white/50" : "text-muted-2"} /></div>
                <div className="mt-3"><p className="text-[14px] font-bold">{category.name}</p><p className={`mt-0.5 text-[12px] ${index === 0 ? "text-white/55" : "text-muted"}`}>{category.description || "Kh?m ph? s? ki?n"}</p></div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container-page">
          <SectionHeader eyebrow="???c quan t?m" title="??m nh?c ?ang ch?y v?" description="M?t v?i s? ki?n ???c nhi?u ng??i theo d?i nh?t hi?n t?i." actionLabel="Xem l?ch" actionTo="/events" />
          <EventGrid events={featured.length ? featured : upcoming.slice(0, 3)} />
        </div>
      </section>

      <section className="pb-12">
        <div className="container-page">
          <div className="grid gap-6 rounded-xl bg-ink-900 px-6 py-7 text-white md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-accent"><Sparkles size={13} />Tr? l? Soundpass</p>
              <h2 className="mt-2 font-display text-xl font-bold sm:text-2xl">Ch?a bi?t ch?n ??m n?o? H?i tr? l? m?t c?u.</h2>
              <p className="mt-2 max-w-2xl text-[13px] leading-6 text-white/60">V? d?: "Cu?i tu?n n?y c? g? ? TP. H? Ch? Minh?" ho?c "T?m s? ki?n EDM d??i 500.000?".</p>
            </div>
            <div className="flex flex-wrap gap-2 md:flex-col"><Link to="/chatbot" className="btn btn-primary"><Bot size={16} />M? tr? l? AI</Link></div>
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-white pb-16 pt-12">
        <div className="container-page">
          <SectionHeader eyebrow="Quy tr?nh" title="B?n b??c l? c? v?" description="Thi?t k? t?i gi?n ?? ??t v? nhanh c? tr?n ?i?n tho?i." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[{ icon: Search, title: "T?m s? ki?n", text: "L?c theo th?nh ph?, ng?y, th? lo?i v? m?c gi?." },{ icon: Ticket, title: "Ch?n ch?", text: "Ch?n gh? tr?n s? ?? ho?c s? l??ng v? ??ng." },{ icon: QrCode, title: "Thanh to?n", text: "?i?n th?ng tin, ?p m? gi?m gi? n?u c?." },{ icon: CalendarDays, title: "Nh?n v?", text: "M? QR hi?n ngay trong V? c?a t?i." }].map((step, index) => { const Icon = step.icon; return (
              <div key={step.title} className="flex gap-3 rounded-lg border border-line p-4"><div className="flex flex-col items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-md bg-ink-900 text-white"><Icon size={16} /></span><span className="text-[10px] font-bold text-muted-2">0{index + 1}</span></div><div><p className="text-[14px] font-bold text-ink-900">{step.title}</p><p className="mt-1 text-[12px] leading-5 text-muted">{step.text}</p></div></div>
            ); })}
          </div>
        </div>
      </section>
    </>
  );
}
