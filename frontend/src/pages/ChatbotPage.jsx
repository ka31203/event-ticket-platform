import { ArrowRight, Info, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import ChatbotWindow from "../components/ChatbotWindow.jsx";

export default function ChatbotPage() {
  return (
    <div className="container-page py-8 sm:py-10">
      <div className="mb-6">
        <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
          <Sparkles size={13} />
          Trợ lý Soundpass
        </p>
        <h1 className="mt-1.5 font-display text-2xl font-extrabold text-ink-900 sm:text-[30px]">
          Hỏi trợ lý để tìm sự kiện nhanh hơn
        </h1>
        <p className="mt-2 max-w-2xl text-[13px] leading-6 text-muted">
          Trợ lý dùng kiểu RAG: hệ thống truy xuất dữ liệu sự kiện thật (nghệ sĩ, ngày diễn, giờ diễn, địa điểm, giá vé) rồi trả lời đúng theo dữ liệu đó.
          Bạn có thể hỏi tự nhiên, không cần theo mẫu câu hỏi có sẵn.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <ChatbotWindow inline />

        <aside className="space-y-4">
          <div className="card p-4 text-[12px] leading-6 text-muted">
            <p className="flex items-center gap-2 text-[13px] font-bold text-ink-900">
              <Info size={16} className="text-ink-600" />
              Trợ lý có thể giúp gì?
            </p>
            <ul className="mt-2 list-inside list-disc space-y-1">
              <li>Tìm lịch diễn theo tên nghệ sĩ/ca sĩ.</li>
              <li>Hỏi địa điểm, ngày giờ, giá vé của sự kiện.</li>
              <li>Gợi ý sự kiện theo khu vực, thể loại, ngân sách.</li>
              <li>Hướng dẫn quy trình đặt vé và thanh toán.</li>
            </ul>
            <p className="mt-3 border-t border-line pt-3 text-[11px] text-muted-2">
              Câu trả lời được tạo từ dữ liệu Soundpass. Luôn kiểm tra trang chi tiết sự kiện trước khi thanh toán.
            </p>
          </div>

          <Link to="/events" className="btn btn-secondary btn-block">
            Tự xem tất cả sự kiện
            <ArrowRight size={14} />
          </Link>
        </aside>
      </div>
    </div>
  );
}
