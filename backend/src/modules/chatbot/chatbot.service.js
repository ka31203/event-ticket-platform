import { prisma } from "../../lib/prisma.js";
import { compact, eventToContext, findBudget, findCategory, findCity, findTopics, formatPrice, resolveArtists, scoreEvent } from "./knowledge.js";

const reply = (text, extra = {}) => ({ text, eventIds: [], artist: null, topics: [], intent: "static", sources: [], ...extra });

const STATIC = {
  buy: reply(
    "Để mua vé: chọn sự kiện → chọn khu vực/ghế hoặc số lượng vé (tối đa 8 ghế/đơn) → bấm “Tiếp tục”. Ở bước thanh toán, bạn điền họ tên, email, số điện thoại rồi chọn MB Bank (quét VietQR, hệ thống đối soát tự động qua SePay) hoặc MoMo. Đơn được giữ 30 phút với MB Bank hoặc 10 phút với MoMo; mã QR vé chỉ được cấp sau khi hệ thống xác nhận đã thu tiền (trạng thái PAID).",
    { links: [{ label: "Xem sự kiện đang mở bán", to: "/events" }] },
  ),
  cancel: reply(
    "Soundpass hiện chưa hỗ trợ tự hủy vé hoặc hoàn tiền trực tuyến. Đơn chưa thanh toán sẽ tự hết hạn sau 30 phút (MB Bank) hoặc 10 phút (MoMo) và tự giải phóng ghế. Với đơn đã thanh toán cần đính chính hoặc hỗ trợ, hãy giữ mã đơn và liên hệ ban tổ chức để được xử lý thủ công.",
    { links: [{ label: "Xem đơn và vé của tôi", to: "/my-tickets" }] },
  ),
  greeting: reply("Chào bạn! Mình là trợ lý Soundpass. Mình có thể cho bạn biết nghệ sĩ đang diễn ở đâu, lịch diễn mấy giờ, giá vé, địa điểm hoặc hướng dẫn đặt vé."),
  offtopic: reply(
    "Mình là trợ lý Soundpass, chỉ hỗ trợ thông tin sự kiện, nghệ sĩ, lịch diễn, địa điểm, giờ diễn, giá vé và quy trình đặt vé. Bạn thử hỏi: “Suboi có lịch diễn ở đâu và mấy giờ?” nhé.",
    { intent: "offtopic" },
  ),
  empty: reply("Bạn muốn hỏi về nghệ sĩ, sự kiện hay lịch diễn nào? Mình sẵn sàng hỗ trợ.", { intent: "help" }),
};

function detectAskedArtist(message) {
  const t = compact(message);
  return /(ca si|nghe si|ban nhac|dj|rapper|artist)/.test(t);
}

async function retrieve({ message, history = [] }) {
  const topics = findTopics(message);
  const artists = resolveArtists(message, history);
  const askedArtist = detectAskedArtist(message);
  const city = findCity(message);
  const category = findCategory(message);
  const budget = findBudget(message);

  // RAG retrieval: lấy dữ liệu thật từ DB
  const events = await prisma.event.findMany({
    where: { status: { in: ["PUBLISHED", "COMPLETED"] } },
    include: {
      region: true,
      category: true,
      ticketTypes: { where: { status: { in: ["ACTIVE", "SOLD_OUT", "INACTIVE"] } }, orderBy: { price: "asc" } },
    },
    orderBy: [{ startDate: "asc" }, { createdAt: "desc" }],
    take: 60,
  });

  const contexts = events.map(eventToContext).map((ctx) => {
    const event = events.find((e) => (e.slug || e.id) === ctx.id);
    return { ...ctx, _start: event?.startDate || null };
  });

  let matched = contexts.filter((ctx) => {
    if (artists.length > 0) {
      const ok = artists.some((a) => {
        const ca = compact(a);
        return ca && (compact(ctx.artist).includes(ca) || compact(ctx.title).includes(ca) || compact(`${ctx.title} ${ctx.artist} ${ctx.description}`).includes(ca));
      });
      if (!ok) return false;
    }
    if (city && ctx.citySlug !== city) return false;
    if (category && ctx.categorySlug !== category) return false;
    if (budget && ctx.priceFrom > 0 && ctx.priceFrom > budget) return false;
    return true;
  });

  // Nới lỏng nếu lọc quá chặt nhưng có nhắc nghệ sĩ
  if (matched.length === 0 && artists.length > 0) {
    matched = contexts.filter((ctx) =>
      artists.some((a) => {
        const ca = compact(a);
        return ca && (compact(ctx.artist).includes(ca) || compact(ctx.title).includes(ca));
      }),
    );
  }
  if (matched.length === 0 && city) matched = contexts.filter((ctx) => ctx.citySlug === city);

  const ranked = matched
    .map((ctx) => ({ ctx, score: scoreEvent(ctx, { message, artists, city, category, budget, topics }) }))
    .sort((a, b) => b.score - a.score || new Date(a.ctx._start || 0) - new Date(b.ctx._start || 0))
    .map((x) => x.ctx);

  const upcoming = ranked.length > 0 ? ranked : contexts.filter((c) => c.status === "PUBLISHED").slice(0, 5);
  const limit = topics.schedule ? 5 : 3;

  // totalMatched phản ánh số sự kiện khớp thật; không dùng upcoming (fallback gợi ý) để khỏi bịa "nghệ sĩ có show".
  return { topics, artists, askedArtist, city, category, budget, events: upcoming.slice(0, limit), totalMatched: ranked.length, allCount: contexts.length };
}

function buildEventAnswer(query, r) {
  const { artists, askedArtist, topics, events, totalMatched } = r;
  const artistLabel = artists.join(", ");
  const hasArtist = artists.length > 0;
  const hasFilter = Boolean(r.city || r.category || r.budget);

  if (askedArtist && !hasArtist) {
    return reply("Mình chưa thấy tên nghệ sĩ trong câu hỏi. Bạn cho mình tên nghệ sĩ để mình kiểm tra lịch diễn, địa điểm và giờ diễn nhé.", {
      intent: "event",
      links: [{ label: "Xem sự kiện đang mở bán", to: "/events" }],
    });
  }

  if (hasArtist && totalMatched === 0) {
    return reply(`Mình chưa thấy ${artistLabel} có lịch diễn phù hợp trong hệ thống Soundpass. Bạn thử hỏi tên nghệ sĩ khác hoặc xem các sự kiện đang mở bán nhé.`, {
      artist: artistLabel,
      intent: "event",
      links: [{ label: "Xem sự kiện đang mở bán", to: "/events" }],
    });
  }

  if (events.length === 0) {
    if (hasArtist) {
      return reply(`Mình chưa thấy ${artistLabel} có lịch diễn phù hợp trong hệ thống Soundpass. Bạn thử hỏi tên nghệ sĩ khác hoặc xem các sự kiện đang mở bán nhé.`, {
        artist: artistLabel,
        topics: Object.keys(topics).filter((k) => topics[k]),
        intent: "event",
        links: [{ label: "Xem tất cả sự kiện", to: "/events" }],
      });
    }
    return reply("Mình chưa tìm thấy sự kiện phù hợp với yêu cầu này. Bạn thử đổi thành phố, thể loại, tên nghệ sĩ hoặc mức giá xem sao.", {
      topics: Object.keys(topics).filter((k) => topics[k]),
      intent: "event",
      links: [{ label: "Xem tất cả sự kiện", to: "/events" }],
    });
  }

  const needsWhere = Boolean(topics.where || topics.schedule || (hasArtist && (topics.exist || topics.when)));
  const needsWhen = Boolean(topics.when || topics.schedule || (hasArtist && topics.exist) || true);
  const needsPrice = Boolean(topics.price || (!topics.where && !topics.when && !topics.schedule));

  const lines = events.map((event, index) => {
    const details = [];
    if (needsWhen) details.push(`${event.date}${event.startTime ? `, ${event.startTime}` : ""}${event.endTime ? `–${event.endTime}` : ""}`);
    if (needsWhere) details.push(`tại ${event.venue}${event.city ? `, ${event.city}` : ""}`);
    if (needsPrice && event.priceFrom) details.push(`giá từ ${formatPrice(event.priceFrom)}`);
    return `${index + 1}. ${event.title}${details.length ? " — " + details.join(" — ") : ""}`;
  });

  let intro;
  if (hasArtist) {
    const verb = topics.exist ? "có xuất hiện trong" : "có";
    intro = `Có nhé, ${artistLabel} ${verb} ${events.length === 1 ? "1 sự kiện" : `${events.length} sự kiện`} trong hệ thống Soundpass.`;
  } else if (hasFilter || topics.schedule) {
    intro = `Mình tìm thấy ${events.length === 1 ? "1 sự kiện phù hợp" : `${events.length} sự kiện phù hợp`}.`;
  } else {
    intro = "Mình gợi ý một số sự kiện đang mở bán:";
  }

  const note = totalMatched > events.length ? ` (Mình liệt kê ${events.length}/${totalMatched} sự kiện gần nhất.)` : "";
  const closing = " Bạn bấm vào thẻ sự kiện bên dưới để xem chi tiết và đặt vé nhé.";

  return reply(`${intro}\n${lines.join("\n")}${note}${closing}`, {
    eventIds: events.map((e) => e.id),
    artist: artistLabel || null,
    topics: Object.keys(topics).filter((k) => topics[k]),
    intent: "event",
    sources: events.map((e) => ({ type: "event", id: e.id, label: e.title })),
  });
}

export async function answerQuestion({ message, history = [] } = {}) {
  const query = String(message || "").trim();
  if (!query) return { ...STATIC.empty, mode: "rag-local" };

  let retrieval;
  try {
    retrieval = await retrieve({ message: query, history });
  } catch (error) {
    console.error("[chatbot] Lỗi truy xuất dữ liệu:", error.message);
    return { ...reply("Mình đang gặp lỗi khi tra cứu dữ liệu sự kiện. Bạn thử lại sau ít phút nhé.", { intent: "error" }), mode: "error" };
  }

  const { topics, artists, city, category, budget } = retrieval;
  let grounded;
  if (topics.buy) grounded = STATIC.buy;
  else if (topics.cancel) grounded = STATIC.cancel;
  else if (topics.greeting && !artists.length && !city && !category && !budget && !topics.where && !topics.when && !topics.schedule && !topics.exist)
    grounded = STATIC.greeting;
  else if (!topics.isDomainRelated && !artists.length && !city && !category && !budget) grounded = STATIC.offtopic;
  else grounded = buildEventAnswer(query, retrieval);

  return { ...grounded, mode: "rag-local" };
}
