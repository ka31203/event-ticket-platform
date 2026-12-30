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

const GENERIC_WORDS = new Set(compact(`
  co khong o dau may gio khi nao lich dien mua ve gia bao nhieu cho toi minh ban
  show su kien tai tp ho chi minh ha noi da nang can tho hai phong hue noi
  ca si nghe si ban nhac rapper dj artist nhac am nhac festival concert
  thoi tiet tiet ngay mai hom nay nay tuan cuoi tuan thu bay chu nhat that that
  them chat luong tot dep toi te hay hoac va nhung cac nay do ay
  dang se da roi van cung chi ma neu thi la gi sao the ve voi nhu
  xin chao hello hi hey vui long giup mua dat thanh toan quy trinh
  huy hoan tien refund cancel khong di duoc muon can co lich
  mot hai ba bon nam
`).split(/\s+/));

// Chỉ cắt ở từ mồi viết thường: tên nghệ sĩ thường viết hoa từng từ ("Bùi Lan Hương", "Không Có Thật").
// Không dùng \b: trong JS không có cờ /u, \b chỉ nhận ASCII nên không cắt được sau "có".
const PHRASE_BOUNDARY = /\s+(?:có|không|hát|diễn|ở|đâu|khi|nào|mấy|giờ|lịch|show|sự|kiện|thế|về|và|hay|cho|tại|được|phù|hợp|trong|nay|đó|ấy|mình|bạn|tôi|ra|sao|gì|dưới|trên|bao|nhiêu|giá|tiền|mua|đặt|thanh|toán|quy|trình|hủy|hoàn|vui|lòng|giúp|nhạc|ca|sĩ|nghệ|sĩ|với|như|một|hai|ba|các|những|đang|sẽ|đã|rồi|vẫn|cũng|chỉ|mà|nếu|thì|là)(?=$|[^A-Za-zÀ-ỹ0-9])/;

function cleanArtistPhrase(phrase) {
  return String(phrase || "")
    .split(PHRASE_BOUNDARY)[0]
    .replace(/[?.!,;:()]+$/g, "")
    .trim();
}

export function extractArtistHints(text) {
  const raw = String(text || "").trim();
  if (!raw) return [];
  const hints = [];

  // Ưu tiên cụm danh xưng sau từ mồi: "Ca sĩ Không Có Thật có lịch...", "show của Vũ."
  const cue = raw.match(/(?:[Cc]a [Ss]ĩ|[Nn]ghệ [Ss]ĩ|ban nhạc|rapper|artist|show của|lịch diễn của|bài hát của|của)\s+([A-ZÀ-Ỹ][A-Za-zÀ-ỹ0-9 .'-]{1,60})/);
  if (cue) {
    const phrase = cleanArtistPhrase(cue[1]);
    if (compact(phrase).length >= 2) hints.push(phrase);
  }

  // Gộp các từ viết hoa liên tiếp thành 1 cụm tên ("Bùi Lan Hương"), không tách từng từ rời.
  const words = raw.split(/[\s,!?;:()]+/).filter(Boolean);
  let current = [];
  const flush = () => {
    if (current.length) {
      const phrase = cleanArtistPhrase(current.join(" "));
      if (compact(phrase).length >= 2) hints.push(phrase);
      current = [];
    }
  };
  for (const w of words) {
    const cw = compact(w);
    const isNameLike = /[A-ZÀ-Ỹ]/.test(w[0]) && cw.length >= 2 && !GENERIC_WORDS.has(cw);
    if (isNameLike) current.push(w.replace(/[?.!,;:()]+$/g, ""));
    else flush();
  }
  flush();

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
