import { events, locations, categories } from "./events.js";

// Fallback local khi backend chatbot không sẵn sàng. Luồng chính là RAG ở backend.

export const suggestedQuestions = [
  "Suboi có lịch diễn ở đâu và mấy giờ?",
  "Bùi Lan Hương hát ở đâu?",
  "Cuối tuần này có gì ở TP. Hồ Chí Minh?",
  "Tìm sự kiện EDM dưới 500.000 đ",
  "Sự kiện ở Đà Nẵng có gì?",
  "Làm sao để mua vé?",
  "Tôi có thể hủy vé không?",
];

const removeDiacritics = (text) =>
  String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
const normalize = (text) => removeDiacritics(text).toLowerCase();
const now = () => new Date();
const eventDateTime = (event) => new Date(`${event.date}T${event.time}:00`);
const isUpcoming = (event) => eventDateTime(event) >= now() && event.status !== "ended";

const upcomingWeekendRange = () => {
  const today = now();
  const day = today.getDay();
  const daysUntilSaturday = (6 - day + 7) % 7;
  const saturday = new Date(today);
  saturday.setDate(today.getDate() + daysUntilSaturday);
  saturday.setHours(0, 0, 0, 0);
  const sunday = new Date(saturday);
  sunday.setDate(saturday.getDate() + 1);
  sunday.setHours(23, 59, 59, 999);
  return [saturday, sunday];
};

const findCity = (text) => {
  const t = normalize(text);
  if (/(ho chi minh|hcm|sai gon|saigon)/.test(t)) return "hcm";
  if (/(ha noi|hanoi)/.test(t)) return "hn";
  if (/(da nang|danang)/.test(t)) return "dn";
  if (/(can tho|cantho)/.test(t)) return "ct";
  if (/(hai phong|haiphong)/.test(t)) return "hp";
  if (/\bhue\b/.test(t)) return "hue";
  return null;
};

const findCategory = (text) => {
  const t = normalize(text);
  if (/(edm|electronic|house|techno|club)/.test(t)) return "edm";
  if (/(indie)/.test(t)) return "indie";
  if (/(acoustic|unplugged)/.test(t)) return "acoustic";
  if (/(rap|hip hop|hiphop)/.test(t)) return "rap";
  if (/(festival|le hoi)/.test(t)) return "festival";
  if (/(live|concert|hoa nhac|nhac song|rock|metal)/.test(t)) return "live";
  return null;
};

const findBudget = (text) => {
  const t = normalize(text).replace(/\./g, "").replace(/,/g, "");
  const million = t.match(/(\d+(?:\.\d+)?)\s*(trieu|tr)/);
  if (million) return Math.round(Number(million[1]) * 1000000);
  const thousand = t.match(/(\d+)\s*k\b/);
  if (thousand) return Number(thousand[1]) * 1000;
  const plain = t.match(/(\d{5,})/);
  if (plain) return Number(plain[1]);
  return null;
};

const formatPrice = (value) => `${Number(value || 0).toLocaleString("vi-VN")} đ`;
const locationName = (id) => locations.find((location) => location.id === id)?.name || "";
const categoryName = (id) => categories.find((category) => category.id === id)?.name || "";

const cleanForMatch = (value) => normalize(value).replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const artistNames = Array.from(
  new Set(
    events.flatMap((event) =>
      String(event.artist || "")
        .split(/[,/&]|\s+và\s+|\bft\.?\b|\bfeat\.?\b/i)
        .map((name) => name.trim())
        .filter((name) => cleanForMatch(name).length >= 3),
    ),
  ),
);
const findArtists = (text) => {
  const padded = ` ${cleanForMatch(text)} `;
  return artistNames.filter((name) => new RegExp(`(^|\\s)${escapeRegex(cleanForMatch(name))}(\\s|$)`).test(padded));
};
const matchesArtist = (event, artists) => {
  if (artists.length === 0) return true;
  const haystack = cleanForMatch(event.artist || "");
  return artists.some((name) => haystack.includes(cleanForMatch(name)));
};

const pickEvents = ({ city, category, budget, artists = [], weekendOnly, limit = 3 }) => {
  let result = events.filter((event) => isUpcoming(event));
  if (city) result = result.filter((event) => event.locationId === city);
  if (category) result = result.filter((event) => event.category === category);
  if (budget) result = result.filter((event) => event.priceFrom <= budget);
  if (artists.length > 0) result = result.filter((event) => matchesArtist(event, artists));
  if (weekendOnly) {
    const [saturday, sunday] = upcomingWeekendRange();
    result = result.filter((event) => {
      const date = eventDateTime(event);
      return date >= saturday && date <= sunday;
    });
  }
  return result.sort((a, b) => eventDateTime(a) - eventDateTime(b)).slice(0, limit);
};

const buildReply = (text, eventList) => {
  if (eventList.length === 0) {
    return "Mình chưa tìm thấy sự kiện nào khớp với yêu cầu này. Bạn thử đổi địa điểm, thể loại, tên nghệ sĩ hoặc mức giá xem sao.";
  }
  if (eventList.length === 1) {
    const event = eventList[0];
    return `${event.name} — ${event.artist} — là lựa chọn phù hợp. Sự kiện diễn ra lúc ${event.time} ngày ${event.date.split("-").reverse().join("/")} tại ${event.venue}, ${locationName(event.locationId)}. Giá vé từ ${formatPrice(event.priceFrom)}.`;
  }
  const names = eventList.map((event) => event.name).join(", ");
  return `Mình tìm thấy ${eventList.length} sự kiện phù hợp: ${names}. Bạn xem gợi ý bên dưới để biết giá và địa điểm nhé.`;
};

export const getChatbotReply = (message) => {
  const text = String(message || "").trim();
  const t = normalize(text);
  const artists = findArtists(text);

  if (!text) return { text: "Bạn muốn tìm sự kiện ở thành phố nào, theo thể loại hay tên nghệ sĩ nào?", eventIds: [] };

  if (/(mua ve|dat ve|thanh toan|payment|checkout|quy trinh)/.test(t)) {
    return {
      text: "Để mua vé: chọn sự kiện → chọn khu vực/ghế → bấm “Tiếp tục”. Ở bước thanh toán, bạn điền thông tin, chọn phương thức (MoMo, VNPay, thẻ hoặc chuyển khoản) rồi xác nhận. Hệ thống giữ chỗ 10 phút trong lúc bạn thanh toán.",
      eventIds: [],
      links: [{ label: "Xem sự kiện đang mở bán", to: "/events" }],
    };
  }

  if (/(huy ve|huy|hoan tien|refund|cancel)/.test(t)) {
    return {
      text: "Bạn có thể hủy vé trước 48 giờ so với giờ diễn tại trang “Vé của tôi”. Phí hủy là 20% giá trị vé; tiền hoàn về trong 3–5 ngày làm việc. Vé đã dùng hoặc đã qua giờ diễn thì không thể hủy.",
      eventIds: [],
      links: [{ label: "Mở Vé của tôi", to: "/my-tickets" }],
    };
  }

  const city = findCity(text);
  const category = findCategory(text);
  const budget = findBudget(text);
  const weekendOnly = /(cuoi tuan|weekend|thu 7|chu nhat|tuan nay)/.test(t);
  const eventList = pickEvents({ city, category, budget, artists, weekendOnly });

  if (/(xin chao|chao|hello|hi\b|hey)/.test(t) && !city && !category && !budget && artists.length === 0) {
    return { text: "Chào bạn! Mình là trợ lý Soundpass. Bạn có thể hỏi mình về sự kiện theo thành phố, thể loại, tên nghệ sĩ, mức giá, hoặc cách mua/hủy vé.", eventIds: [] };
  }

  if (city || category || budget || artists.length > 0 || weekendOnly || /(su kien|event|concert|nhac|goi y|tim|co gi|lich dien|o dau|may gio)/.test(t)) {
    const filters = [];
    if (city) filters.push(`ở ${locationName(city)}`);
    if (category) filters.push(`thể loại ${categoryName(category)}`);
    if (artists.length > 0) filters.push(`nghệ sĩ ${artists.join(", ")}`);
    if (budget) filters.push(`giá dưới ${formatPrice(budget)}`);
    if (weekendOnly) filters.push("vào cuối tuần");
    const intro = filters.length > 0 ? `Mình tìm sự kiện ${filters.join(", ")}. ` : "";
    return { text: intro + buildReply(text, eventList), eventIds: eventList.map((event) => event.id) };
  }

  return {
    text: "Mình có thể giúp bạn tìm sự kiện theo thành phố, thể loại, tên nghệ sĩ và mức giá; giải thích cách mua vé và chính sách hủy vé. Bạn thử hỏi: “Cuối tuần này có gì ở Đà Nẵng?” hoặc “Có show của Suboi không?”",
    eventIds: [],
    links: [{ label: "Xem tất cả sự kiện", to: "/events" }],
  };
};
