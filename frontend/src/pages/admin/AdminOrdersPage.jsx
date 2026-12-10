import { useEffect, useMemo, useState } from "react";
import { Eye, RefreshCw, Search } from "lucide-react";
import { adminApi, apiMessage } from "../../services/adminApi.js";
import { formatVnd } from "../../utils/format.js";
import { useAppStore } from "../../store/appStore.js";
import Modal from "../../components/Modal.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import { AdminCard, AdminPageHeader, Currency, TableShell } from "./AdminParts.jsx";

const formatDateTime = (value) => {
  if (!value) return "—";
  if (typeof value === "string" && /^\d{2}\/\d{2}\/\d{4}/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
};

const normalizeOrder = (order) => ({
  ...order,
  createdAt: formatDateTime(order.createdAt),
});

const receiptStatusLabel = (status) => ({
  SENT: "Đã gửi",
  PENDING: "Đang gửi",
  FAILED: "Gửi lỗi",
}[status] || "Chưa có trạng thái");

export default function AdminOrdersPage() {
  const pushToast = useAppStore((state) => state.pushToast);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [detail, setDetail] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await adminApi.listOrders();
      setOrders((Array.isArray(data) ? data : []).map(normalizeOrder));
      setOffline(false);
    } catch (error) {
      setOrders([]);
      setOffline(true);
      pushToast({ type: "error", title: "Không tải được đơn hàng", message: apiMessage(error, "Không tải được đơn hàng từ hệ thống.") });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return orders.filter((order) => {
      const matchQuery = !keyword || `${order.id} ${order.customer} ${order.event} ${order.email || ""}`.toLowerCase().includes(keyword);
      const matchStatus = status === "all" || order.status === status;
      return matchQuery && matchStatus;
    });
  }, [orders, query, status]);

  const revenue = filtered.filter((order) => order.status === "paid").reduce((sum, order) => sum + Number(order.amount || 0), 0);

  return (
    <>
      <AdminPageHeader
        eyebrow="Bán hàng"
        title="Đơn hàng"
        description={`${filtered.length} đơn trong kết quả lọc · Doanh thu đã thu ${formatVnd(revenue)}.`}
        actions={[
          <button key="refresh" type="button" onClick={load} className="btn btn-secondary btn-sm">
            <RefreshCw size={14} />
            Làm mới
          </button>,
        ]}
      />

      {offline && (
        <p className="mb-4 rounded-md border border-warning/30 bg-warning-soft px-3 py-2.5 text-[12px] text-warning">
          Không kết nối được API đơn hàng. Vui lòng thử làm mới.
        </p>
      )}

      <AdminCard title="Danh sách đơn hàng" bodyClassName="">
        <div className="flex flex-wrap gap-2 border-b border-line p-3">
          <div className="relative min-w-[220px] flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-2" />
            <input
              className="input h-9 pl-9"
              placeholder="Tìm mã đơn, tên, email khách hàng, sự kiện..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <select className="select h-9 w-auto" value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Lọc theo trạng thái đơn">
            <option value="all">Mọi trạng thái</option>
            <option value="paid">Đã thanh toán</option>
            <option value="pending">Chờ thanh toán</option>
            <option value="refunded">Đã hoàn tiền</option>
            <option value="cancelled">Đã hủy</option>
          </select>
        </div>

        {loading ? (
          <div className="p-8 text-center text-[13px] text-muted">Đang tải đơn hàng...</div>
        ) : filtered.length === 0 ? (
          <div className="p-4"><EmptyState icon={Search} title="Không có đơn hàng phù hợp" description="Thử đổi từ khóa hoặc trạng thái." /></div>
        ) : (
          <TableShell head={["Mã đơn", "Khách hàng", "Sự kiện", "Phương thức", "Tổng tiền", "Trạng thái", "Thời gian", ""]}>
            {filtered.map((order) => (
              <tr key={order.id} className="hover:bg-paper/60">
                <td className="whitespace-nowrap px-4 py-3 font-mono text-[12px] font-semibold text-ink-900">{order.id}</td>
                <td className="whitespace-nowrap px-4 py-3">
                  <p>{order.customer}</p>
                  {order.email ? <p className="mt-0.5 text-[11px] text-muted">{order.email}</p> : null}
                </td>
                <td className="max-w-[200px] truncate px-4 py-3 text-muted">{order.event}</td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{order.method}</td>
                <td className="whitespace-nowrap px-4 py-3"><Currency value={order.amount} /></td>
                <td className="whitespace-nowrap px-4 py-3"><StatusBadge status={order.status} /></td>
                <td className="whitespace-nowrap px-4 py-3 text-[12px] text-muted">{order.createdAt}</td>
                <td className="px-4 py-3">
                  <button type="button" onClick={() => setDetail(order)} className="btn btn-ghost btn-sm px-2" aria-label={`Xem đơn ${order.id}`}>
                    <Eye size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </TableShell>
        )}
      </AdminCard>

      <Modal
        open={Boolean(detail)}
        title="Chi tiết đơn hàng"
        description={detail?.id}
        size="sm"
        onClose={() => setDetail(null)}
        footer={<button type="button" className="btn btn-secondary btn-sm" onClick={() => setDetail(null)}>Đóng</button>}
      >
        {detail && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
            <div className="col-span-2">
              <dt className="text-muted">Sự kiện</dt>
              <dd className="mt-0.5 font-semibold text-ink-900">{detail.event}</dd>
            </div>
            <div>
              <dt className="text-muted">Khách hàng</dt>
              <dd className="mt-0.5 font-semibold text-ink-900">{detail.customer}</dd>
              {detail.email ? <dd className="mt-0.5 text-[12px] text-muted">{detail.email}</dd> : null}
            </div>
            <div>
              <dt className="text-muted">Thời gian tạo</dt>
              <dd className="mt-0.5 font-semibold text-ink-900">{detail.createdAt}</dd>
            </div>
            <div>
              <dt className="text-muted">Phương thức</dt>
              <dd className="mt-0.5 font-semibold text-ink-900">{detail.method}</dd>
            </div>
            <div>
              <dt className="text-muted">Biên nhận email</dt>
              <dd className="mt-0.5 font-semibold text-ink-900">{receiptStatusLabel(detail.receiptEmailStatus)}</dd>
              {detail.receiptEmailError ? <dd className="mt-1 text-[11px] text-danger">{detail.receiptEmailError}</dd> : null}
            </div>
            <div>
              <dt className="text-muted">Trạng thái</dt>
              <dd className="mt-0.5"><StatusBadge status={detail.status} /></dd>
            </div>
            {detail.transactionCode ? (
              <div className="col-span-2">
                <dt className="text-muted">Mã giao dịch</dt>
                <dd className="mt-0.5 font-mono text-[12px] font-semibold text-ink-900">{detail.transactionCode}</dd>
              </div>
            ) : null}
            <div className="col-span-2 border-t border-line pt-3">
              <dt className="text-muted">Tổng tiền</dt>
              <dd className="mt-0.5 font-display text-xl font-extrabold text-ink-900">{formatVnd(detail.amount)}</dd>
            </div>
          </dl>
        )}
      </Modal>
    </>
  );
}
