import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Clock3, Copy, ShieldCheck } from "lucide-react";
import { formatVnd } from "../utils/format.js";
import { buildVietQrImageUrl } from "../utils/bookings.js";
import EmptyState from "../components/EmptyState.jsx";
import Stepper from "../components/Stepper.jsx";
import { api } from "../services/api.js";
import { useAuthStore } from "../store/authStore.js";

export default function PaymentPendingPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const orderCode = params.get("order");
  const token = useAuthStore((state) => state.token);
  const [booking, setBooking] = useState(null);
  const [loadError, setLoadError] = useState("");
  const method = String(booking?.paymentMethod || "").toUpperCase();
  const isBankTransfer = method === "MBBANK" || method.includes("MB") || method.includes("CHUY");
  const paymentQrImage = isBankTransfer ? buildVietQrImageUrl(booking) : "";
  useEffect(() => {
    if (!orderCode || !token) return undefined;
    let active = true;
    const refresh = async () => {
      try {
        const { data: response } = await api.get(`/orders/${encodeURIComponent(orderCode)}`);
        const order = response.data || response;
        if (!active) return;
        const local = { ...order, id: order.orderCode || order.id, eventId: order.eventId || order.event?.id, total: order.totalAmount ?? order.total, seats: order.seats || [], paymentMethod: order.paymentMethod || "MoMo", eventName: order.event?.title };
        setBooking(local);
        if (order.paymentStatus === "PAID") navigate(`/payment/success?order=${encodeURIComponent(orderCode)}`, { replace: true });
        if (order.paymentStatus === "FAILED") setLoadError("Giao dịch thất bại hoặc đơn đã hết hạn.");
      } catch (error) {
        if (active) setLoadError(error.response?.data?.message || "Không kiểm tra được trạng thái thanh toán.");
      }
    };
    refresh();
    const timer = window.setInterval(refresh, 3000);
    return () => { active = false; window.clearInterval(timer); };
  }, [orderCode, token, navigate]);
  if (!orderCode || !token) {
    return (
      <div className="container-page py-12">
        <EmptyState
          icon={Clock3}
          title="Không thể tải đơn thanh toán"
          description={loadError || "Đăng nhập lại để theo dõi đơn hàng."}
          actionLabel="Về trang chủ"
          actionTo="/"
        />
      </div>
    );
  }

  if (booking?.paymentStatus === "PAID") {
    return (
      <div className="container-page max-w-2xl py-12 text-center">
        <div className="card p-8">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success text-white">
            <CheckCircle2 size={28} />
          </span>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-ink-900">Đơn đã thanh toán</h1>
          <p className="mt-2 text-[13px] text-muted">Mã QR đã sẵn sàng trong Vé của tôi.</p>
          <Link to={`/payment/success?order=${encodeURIComponent(orderCode)}`} className="btn btn-primary btn-sm mt-5">
            Xem vé của tôi
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="container-page max-w-2xl py-12">
        <EmptyState
          icon={Clock3}
          title={loadError ? "Không tải được đơn thanh toán" : "Đang tải đơn thanh toán..."}
          description={loadError || "Đang kiểm tra trạng thái đơn hàng, vui lòng chờ trong giây lát."}
          actionLabel="Vé của tôi"
          actionTo="/my-tickets"
        />
      </div>
    );
  }

  const eventName = booking?.eventName || booking?.event?.title || "Sự kiện";

  return (
    <div className="container-page max-w-2xl py-9 sm:py-12">
      <div className="mb-6 flex justify-center">
        <Stepper current={1} />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col items-center border-b border-line bg-warning-soft/60 px-6 py-8 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-warning text-white">
            <Clock3 size={28} />
          </span>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-ink-900 sm:text-[28px]">
            Chờ thanh toán
          </h1>
            <p className="mt-2 max-w-md text-[13px] leading-6 text-muted">
            {isBankTransfer
              ? "Đơn được giữ trong 30 phút. Chuyển khoản đúng số tiền và nội dung; trang tự cập nhật khi SePay xác nhận tiền vào MB Bank."
              : "Đơn được tạo trên máy chủ. Trang này tự cập nhật khi máy chủ nhận xác nhận thanh toán hợp lệ."}
          </p>
          <div className="mt-4 rounded-lg border border-line bg-white px-4 py-2.5">
            <p className="text-[11px] uppercase tracking-wide text-muted-2">Mã đặt vé</p>
            <p className="mt-0.5 font-mono text-[16px] font-bold text-ink-900">{booking.orderCode || booking.id}</p>
          </div>
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-2">Sự kiện</p>
            <h2 className="mt-1.5 text-[17px] font-bold text-ink-900">{eventName}</h2>
            <p className="mt-1 text-[13px] text-muted">Mã đơn {booking?.orderCode || orderCode}</p>
          </div>

          <div className="rounded-lg bg-paper/70 px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-muted">Số tiền cần thanh toán</span>
              <span className="font-display text-xl font-extrabold text-ink-900">{formatVnd(booking.total)}</span>
            </div>
            {isBankTransfer ? (
              <div className="mt-4 border-t border-line pt-4 text-center">
                <p className="text-sm font-semibold text-ink-900">Quét QR MB Bank để chuyển khoản</p>
                <img src={paymentQrImage} alt={`QR thanh toán đơn ${booking.orderCode}`} className="mx-auto mt-3 w-full max-w-[270px] rounded-lg border border-line bg-white p-2" />
                <div className="mt-3 rounded-lg bg-white p-3 text-left text-xs">
                  <div className="flex justify-between gap-3"><span className="text-muted">Ngân hàng</span><strong>{booking.paymentDetail?.bank || "MB Bank"}</strong></div>
                  <div className="mt-2 flex justify-between gap-3"><span className="text-muted">Số tài khoản</span><strong className="font-mono">{booking.paymentDetail?.account}</strong></div>
                  <div className="mt-2 flex justify-between gap-3"><span className="text-muted">Chủ tài khoản</span><strong>{booking.paymentDetail?.holder}</strong></div>
                  <div className="mt-2 flex justify-between gap-3"><span className="text-muted">Nội dung chuyển khoản</span><strong className="font-mono">{booking.paymentDetail?.transferNote}</strong></div>
                </div>
                <button type="button" onClick={() => navigator.clipboard?.writeText(booking.paymentDetail?.transferNote || "")} className="btn btn-secondary btn-sm mt-3"><Copy size={13} />Copy nội dung chuyển khoản</button>
              <p className="mt-3 text-xs leading-5 text-muted">Chuyển đúng số tiền và giữ nguyên nội dung. Trang sẽ tự cập nhật sau khi SePay báo giao dịch vào tài khoản MB.</p>
              </div>
            ) : <p className="mt-2 border-t border-line pt-2 text-xs text-muted">Thanh toán được xử lý an toàn qua MoMo. Hoàn tất giao dịch trong ứng dụng MoMo.</p>}
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-line px-4 py-3 text-[12px] leading-5 text-muted">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-success" />
            <p>
              Đơn chưa thanh toán không có mã vé sử dụng được và không cho nhân viên soát vé quét.
              Chỗ giữ sẽ hết hạn sau {isBankTransfer ? "30" : "10"} phút nếu bạn không hoàn tất.
            </p>
          </div>

          <div className="rounded-lg bg-paper px-4 py-3 text-center text-sm text-muted">{loadError || "Đang chờ máy chủ xác nhận thanh toán…"}</div>
          <div className="flex justify-center gap-2">
            <Link to="/checkout" className="btn btn-ghost btn-sm">Quay lại thanh toán</Link>
            <Link to="/my-tickets" className="btn btn-ghost btn-sm">Vé của tôi</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
