// Tiện ích NLP nhẹ cho chatbot (không phụ thuộc dữ liệu tĩnh).
export const normalize = (text) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();

export const compact = (text) =>
  normalize(text).replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

const hasWord = (text, pattern) => new RegExp(`(^|[^a-z0-9])${pattern}([^a-z0-9]|$)`).test(text);

export const formatPrice = (value) => `${Number(value || 0).toLocaleString("vi-VN")} đ`;
export const formatDate = (value) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    const [y, m, day] = String(value || "").split("-");
    return day && m && y ? `${day}/${m}/${y}` : String(value || "");
  }
  return d.toLocaleDateString("vi-VN");
};
export const formatTime = (value) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value || "").slice(11, 16) || "";
  return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", hour12: false });
};

const CITY_PATTERNS = [
  ["hcm", "(ho chi minh|hcm|sai gon|saigon|tp hcm|thanh pho ho chi minh)"],
  ["hn", "(ha noi|hanoi)"],
  ["dn", "(da nang|danang)"],
  ["ct", "(can tho|cantho)"],
  ["hp", "(hai phong|haiphong)"],
  ["hue", "hue"],
];
const CATEGORY_PATTERNS = [
  ["edm", "(edm|electronic|house|techno|club|dj)"],
  ["indie", "indie"],
  ["acoustic", "(acoustic|unplugged|nhac moc)"],
  ["rap", "(rap|hip hop|hiphop)"],
  ["festival", "(festival|le hoi)"],
  ["live", "(live|concert|hoa nhac|nhac song|rock|metal|giao huong)"],
];
const TOPIC_PATTERNS = {
  where: "(o dau|dia diem|dia chi|venue|cho nao|vi tri|dien ra o|to chuc o)",
  when: "(may gio|may h|luc may|gio nao|thoi gian|khi nao|ngay nao|bat dau|ket thuc|vao luc)",
  schedule: "(lich dien|lich|schedule|nhung ngay|cac ngay|nhung show|cac show|danh sach|sap toi)",
  price: "(gia|bao nhieu|price|tien|re nhat|cao nhat|duoi|tren)",
  buy: "(mua ve|dat ve|thanh toan|payment|checkout|quy trinh|muon ve|muon mua|cach mua)",
  cancel: "(huy ve|huy|hoan tien|refund|cancel|khong di duoc)",
  exist: "(co hat|co dien|co tham gia|co show|co su kien|co khong|co lich)",
  greeting: "(xin chao|chao ban|chao|hello|hi|hey)",
};
const REFERRAL_PATTERN = /(ca si nay|nghe si nay|ban ay|anh ay|co ay|show do|nguoi do|toi vua hoi|vua nhac)/;

export function findTopics(text) {
  const source = compact(text);
  const topics = {};
  for (const [topic, pattern] of Object.entries(TOPIC_PATTERNS)) topics[topic] = hasWord(source, pattern);
  const isDomainRelated =
    Object.entries(topics).some(([topic, active]) => active && topic !== "greeting") ||
    /(su kien|event|concert|nhac|festival|am nhac|ca si|nghe si|ve|dien|show|lich)/.test(source);
  return { ...topics, isDomainRelated };
}

export function findCity(text) {
  const source = compact(text);
  for (const [id, pattern] of CITY_PATTERNS) if (hasWord(source, pattern)) return id;
  return null;
}
export function findCategory(text) {
  const source = compact(text);
  for (const [id, pattern] of CATEGORY_PATTERNS) if (hasWord(source, pattern)) return id;
  return null;
}
export function findBudget(text) {
  const source = compact(text).replace(/\s+/g, "");
  const million = source.match(/(\d+(?:\.\d+)?)(trieu|tr)/);
  if (million) return Math.round(Number(million[1]) * 1000000);
  const thousand = source.match(/(\d+)k/);
  if (thousand) return Number(thousand[1]) * 1000;
  const plain = source.match(/(\d{5,})/); // tránh bắt nhầm giờ/ngày
  return plain ? Number(plain[1]) : null;
}

export function extractArtistHints(text) {
  const raw = String(text || "").trim();
  if (!raw) return [];
  const hints = [];
  const m = raw.match(/(?:ca si|nghe si|show|lich dien|cua|co)\s+([A-Za-zÀ-ỹ0-9 .'-]{2,60})/i);
  if (m) hints.push(m[1].trim());
  const words = raw.split(/[\s,!?;:()]+/).filter(Boolean);
  for (const w of words) {
    const cw = compact(w);
    if (
      cw.length >= 3 &&
      /[A-ZÀ-Ỹ]/.test(w[0]) &&
      !/^(Co|Khong|O|Dau|May|Gio|Khi|Nao|Lich|Dien|Mua|Ve|Gia|Bao|Nhieu|Cho|Toi|Minh|Ban|Show|Su|Kien|Tai|Tp|Ho|Chi|Minh|Ha|Noi|Da|Nang|Can|Tho|Hai|Phong|Hue)$/i.test(w)
    ) {
      hints.push(w.replace(/[?.!,]+$/g, ""));
    }
  }
  return [...new Set(hints.map((h) => h.trim()).filter((h) => compact(h).length >= 2))].slice(0, 4);
}

export function resolveArtists(message, history = []) {
  const direct = extractArtistHints(message);
  if (direct.length > 0 && !REFERRAL_PATTERN.test(compact(message))) return direct;
  if (REFERRAL_PATTERN.test(compact(message))) {
    for (const item of [...history].reverse()) {
      if (item?.artist) return [String(item.artist)];
      const from = extractArtistHints(item?.text || "");
      if (from.length > 0) return [from[0]];
    }
  }
  return direct;
}

export function eventToContext(event) {
  const minPrice = (event.ticketTypes || []).reduce((m, t) => (m === null || Number(t.price) < m ? Number(t.price) : m), null);
  const maxPrice = (event.ticketTypes || []).reduce((m, t) => (m === null || Number(t.price) > m ? Number(t.price) : m), null);
  return {
    id: event.slug || event.id,
    title: event.title,
    artist: event.organizer || "",
    city: event.region?.name || "",
    citySlug: event.region?.slug || "",
    venue: event.location,
    address: event.address,
    category: event.category?.name || "",
    categorySlug: event.category?.slug || "",
    date: formatDate(event.startDate),
    startTime: formatTime(event.startDate),
    endTime: formatTime(event.endDate),
    status: event.status,
    priceFrom: minPrice ?? 0,
    priceTo: maxPrice ?? 0,
    ticketTypes: (event.ticketTypes || []).map((t) => ({ name: t.name, price: Number(t.price), available: Math.max(0, t.quantity - t.sold) })),
    description: String(event.description || "").slice(0, 300),
  };
}

export function scoreEvent(ctx, { message, artists, city, category, budget, topics }) {
  let score = 0;
  const hay = compact(`${ctx.title} ${ctx.artist} ${ctx.city} ${ctx.venue} ${ctx.category} ${ctx.description}`);
  const msg = compact(message);
  for (const a of artists) {
    const ca = compact(a);
    if (ca && (compact(ctx.artist).includes(ca) || compact(ctx.title).includes(ca) || hay.includes(ca))) score += 120;
  }
  if (city && ctx.citySlug === city) score += 25;
  if (category && ctx.categorySlug === category) score += 20;
  if (budget && ctx.priceFrom > 0 && ctx.priceFrom <= budget) score += 15;
  if (topics.schedule) score += 3;
  for (const token of msg.split(" ").filter((t) => t.length >= 3)) {
    if (hay.includes(token)) score += 2;
  }
  if (ctx.status === "PUBLISHED") score += 5;
  return score;
}
