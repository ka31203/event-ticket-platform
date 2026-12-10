import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock3, XCircle } from "lucide-react";
import { api } from "../services/api.js";
import { useAuthStore } from "../store/authStore.js";
import { formatVnd } from "../utils/format.js";
import Stepper from "../components/Stepper.jsx";
import QRCodeTicket from "../components/QRCodeTicket.jsx";
import { useAppStore } from "../store/appStore.js";

export default function PaymentResultPage() {
  const [params] = useSearchParams();
  const orderCode = params.get("order") || params.get("orderId") || params.get("booking");
  const token = useAuthStore((state) => state.token);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [resendingReceipt, setResendingReceipt] = useState(false);
  const [receiptRetryError, setReceiptRetryError] = useState("");

  useEffect(() => {
    if (!orderCode || !token) return undefined;
    let active = true;
    const refresh = async () => {
      try {
        const response = await api.get(`/orders/${encodeURIComponent(orderCode)}`);
        const raw = response.data?.data || response.data;
        const data = raw.order || raw;
        if (active) {
          setOrder(data);
          if (data.paymentStatus === "PAID") {
            const booking = { ...data, id: data.id || data.orderCode, eventId: data.eventId || data.event?.id, total: data.total ?? data.totalAmount, seats: data.seats || [], status: "confirmed", paymentStatus: "PAID", paymentMethod: data.paymentMethod || "MoMo", qrValue: data.qrValue || data.ticketCodes?.[0] || "", zoneName: data.zoneName || data.items?.map((item) => item.name).join(", ") || data.event?.title, bookedAt: data.bookedAt || new Date().toISOString(), customer: {} };
            useAppStore.getState().addBooking(booking);
          }
        }
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.message || "Không tải được trạng thái đơn hàng.");
      }
    };
    refresh();
    const timer = window.setInterval(refresh, 3000);
    return () => { active = false; window.clearInterval(timer); };
  }, [orderCode, token]);

  if (!orderCode || error && !order) {
    return <div className="container-page max-w-2xl py-12 text-center"><h1 className="text-xl font-bold">Không thể kiểm tra đơn hàng</h1><p className="mt-2 text-muted">{error || "Đường dẫn trả về MoMo thiếu mã đơn. Hãy vào Vé của tôi để kiểm tra."}</p><Link to="/my-tickets" className="btn btn-primary mt-5">Vé của tôi</Link></div>;
  }
  if (!order) return <div className="container-page py-12 text-center text-muted">Đang đối chiếu thanh toán với máy chủ… {error}</div>;

  const paid = order.paymentStatus === "PAID";
  const failed = order.paymentStatus === "FAILED";
  const ticketCodes = (Array.isArray(order.ticketCodes) ? order.ticketCodes : [order.qrValue]).filter(Boolean);
  const paymentMethod = order.paymentMethod === "MBBANK" || order.paymentMethod === "MB Bank" ? "MB Bank" : "MoMo";
  const receiptMessage = order.receiptEmailStatus === "SENT"
    ? `Biên nhận và mã vé đã được gửi tới ${order.customerEmail || "email nhận đơn"}.`
    : order.receiptEmailStatus === "PENDING"
      ? `Đang gửi biên nhận tới ${order.customerEmail || "email nhận đơn"}.`
      : order.receiptEmailStatus === "FAILED"
        ? `Chưa gửi được email tới ${order.customerEmail || "email nhận đơn"}.${order.receiptEmailError ? ` Lý do: ${order.receiptEmailError}` : " Hãy lưu mã đơn bên dưới để bộ phận hỗ trợ tra cứu."}`
        : `Lưu mã đơn bên dưới để tra cứu; kiểm tra hộp thư rác nếu bạn chưa nhận được biên nhận.`;
  const resendReceipt = async () => {
    if (resendingReceipt) return;
    setResendingReceipt(true);
    setReceiptRetryError("");
    try {
      const response = await api.post(`/orders/${encodeURIComponent(orderCode)}/resend-receipt`);
      const result = response.data?.data || response.data;
      setOrder((current) => ({ ...current, ...result }));
      if (result.receiptEmailStatus === "FAILED") {
        setReceiptRetryError(result.receiptEmailError
          ? `Gửi lại chưa thành công: ${result.receiptEmailError}`
          : "Gửi lại chưa thành công. Vui lòng thử lại sau hoặc liên hệ hỗ trợ cùng mã đơn.");
      }
    } catch (requestError) {
      setReceiptRetryError(requestError.response?.data?.message || "Không gửi lại được biên nhận. Vui lòng thử lại sau.");
    } finally {
      setResendingReceipt(false);
    }
  };

  return (
    <div className="container-page max-w-2xl py-9 sm:py-12">
      <div className="mb-7 flex justify-center"><Stepper current={paid ? 2 : 1} /></div>
      <div className="card p-7 text-center sm:p-9">
        <span className={`mx-auto grid h-14 w-14 place-items-center rounded-full ${paid ? "bg-success" : failed ? "bg-danger" : "bg-warning"} text-white`}>
          {paid ? <CheckCircle2 size={28} /> : failed ? <XCircle size={28} /> : <Clock3 size={28} />}
        </span>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-ink-900">{paid ? "Thanh toán thành công" : failed ? "Thanh toán chưa hoàn tất" : "Đang chờ xác nhận thanh toán"}</h1>
        <p className="mt-2 text-[13px] leading-6 text-muted">
          {paid
            ? `${paymentMethod} đã xác nhận giao dịch. Vé điện tử hiện có trong tài khoản. ${receiptMessage}`
            : failed
              ? "Giao dịch bị từ chối hoặc đã hết hạn. Chỗ giữ vé đã được giải phóng."
              : `Trang tự cập nhật khi máy chủ xác nhận giao dịch từ ${paymentMethod}.`}
        </p>
        {paid && ticketCodes.length > 0 && (
          <section id="paid-ticket-qr" className="mx-auto mt-6 w-full max-w-xl rounded-xl border border-line bg-white p-4 text-left sm:p-5">
            <div className="mb-4 text-center">
              <h2 className="text-base font-bold text-ink-900">QR vé của đơn này</h2>
              <p className="mt-1 text-[12px] text-muted">Mỗi mã QR tương ứng với một vé trong đơn.</p>
            </div>
            <div className="grid justify-items-center gap-4 sm:grid-cols-2">
              {ticketCodes.map((code, index) => (
                <div key={code} className="flex flex-col items-center rounded-lg border border-line bg-paper/50 p-3">
                  <p className="mb-2 text-[12px] font-semibold text-ink-900">Vé {index + 1}/{ticketCodes.length}</p>
                  <QRCodeTicket value={code} size={190} />
                  <code className="mt-2 max-w-full break-all text-center text-[10px] text-muted">{code}</code>
                </div>
              ))}
            </div>
            <p className="mt-3 text-center text-[11px] text-muted">Giữ kín mã QR và xuất trình khi vào cổng.</p>
          </section>
        )}
        {paid && order.receiptEmailStatus === "FAILED" && (
          <div className="mt-4">
            <button type="button" onClick={resendReceipt} disabled={resendingReceipt} className="btn btn-secondary btn-sm">
              {resendingReceipt ? "Đang gửi lại..." : "Gửi lại biên nhận email"}
            </button>
            {receiptRetryError && <p className="mt-2 text-[12px] text-danger">{receiptRetryError}</p>}
          </div>
        )}
        <div className="mx-auto mt-5 max-w-sm rounded-lg bg-paper px-4 py-3 text-left text-[13px]">
          <div className="flex justify-between gap-3"><span className="text-muted">Mã đơn</span><strong className="font-mono">{order.orderCode}</strong></div>
          <div className="mt-2 flex justify-between gap-3"><span className="text-muted">Sự kiện</span><strong className="text-right">{order.event?.title || "Sự kiện"}</strong></div>
          <div className="mt-2 flex justify-between gap-3"><span className="text-muted">Tổng tiền</span><strong>{formatVnd(order.total ?? order.totalAmount)}</strong></div>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {paid && <Link to={`/my-tickets?order=${encodeURIComponent(order.orderCode)}`} className="btn btn-secondary">Xem vé của tôi</Link>}
          {paid && ticketCodes.length > 0 && <Link to={`/my-tickets?order=${encodeURIComponent(order.orderCode)}&showQr=1`} className="btn btn-primary">Mở QR vé</Link>}
          {!paid && !failed && <Link to={`/payment/pending?order=${encodeURIComponent(order.orderCode)}`} className="btn btn-primary">Theo dõi trạng thái</Link>}
          <Link to="/events" className="btn btn-secondary">Danh sách sự kiện</Link>
        </div>
      </div>
    </div>
  );
}
