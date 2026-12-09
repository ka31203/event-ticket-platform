import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, RefreshCw } from "lucide-react";
import { adminApi, apiMessage } from "../../services/adminApi.js";
import { formatVnd } from "../../utils/format.js";
import { useAppStore } from "../../store/appStore.js";
import StatusBadge from "../../components/StatusBadge.jsx";
import { AdminCard, AdminPageHeader, Currency, StatCard, TableShell } from "./AdminParts.jsx";

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
};

export default function AdminOverviewPage() {
  const user = useAppStore((state) => state.user);
  const pushToast = useAppStore((state) => state.pushToast);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Chào buổi sáng" : hour < 18 ? "Chào buổi chiều" : "Chào buổi tối";
  const displayName = user?.name?.split(" ").slice(-1)[0] || "bạn";

  const load = async () => {
    setLoading(true);
    try {
      const data = await adminApi.listOrders();
      setOrders(Array.isArray(data) ? data : []);
    } catch (error) {
      setOrders([]);
      pushToast({ type: "error", title: "Không tải được dữ liệu", message: apiMessage(error, "Không tải được đơn hàng thật từ hệ thống.") });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const stats = useMemo(() => {
    const paid = orders.filter((o) => o.status === "paid");
    const pending = orders.filter((o) => o.status === "pending");
    const revenue = paid.reduce((sum, o) => sum + Number(o.amount || 0), 0);
    return [
      { id: "revenue", label: "Doanh thu đã thu", value: revenue, isCurrency: true, trend: "up", change: `${paid.length} đơn đã thanh toán` },
      { id: "orders", label: "Tổng đơn hàng", value: orders.length, trend: "up", change: `${pending.length} đơn chờ thanh toán` },
      { id: "paid", label: "Đơn đã thanh toán", value: paid.length, trend: "up", change: "Dữ liệu thật từ hệ thống" },
      { id: "pending", label: "Đơn chờ thanh toán", value: pending.length, trend: pending.length ? "down" : "up", change: "Cần theo dõi" },
    ];
  }, [orders]);

  const recent = orders.slice(0, 8);

  return (
    <>
      <AdminPageHeader
        eyebrow="Tổng quan"
        title={`${greeting}, ${displayName}`}
        description="Số liệu đơn hàng thật từ hệ thống Soundpass."
        actions={[
          <button key="refresh" type="button" onClick={load} className="btn btn-secondary btn-sm">
            <RefreshCw size={14} />
            Làm mới
          </button>,
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => <StatCard key={stat.id} stat={stat} />)}
      </div>

      <div className="mt-5">
        <AdminCard
          title="Đơn hàng gần đây"
          description="Đơn thật mới nhất trên hệ thống"
          actions={
            <Link to="/admin/orders" className="link inline-flex items-center gap-1 text-[12px]">
              Xem tất cả
              <ArrowRight size={13} />
            </Link>
          }
          bodyClassName=""
        >
          {loading ? (
            <div className="p-8 text-center text-[13px] text-muted">Đang tải đơn hàng...</div>
          ) : recent.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-muted">Chưa có đơn hàng thật nào.</div>
          ) : (
            <TableShell head={["Mã đơn", "Khách hàng", "Sự kiện", "Thanh toán", "Tổng tiền", "Trạng thái", "Thời gian"]}>
              {recent.map((order) => (
                <tr key={order.id} className="hover:bg-paper/60">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[12px] font-semibold text-ink-900">{order.id}</td>
                  <td className="whitespace-nowrap px-4 py-3">{order.customer}</td>
                  <td className="max-w-[220px] truncate px-4 py-3 text-muted">{order.event}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{order.method}</td>
                  <td className="whitespace-nowrap px-4 py-3"><Currency value={order.amount} /></td>
                  <td className="whitespace-nowrap px-4 py-3"><StatusBadge status={order.status} /></td>
                  <td className="whitespace-nowrap px-4 py-3 text-[12px] text-muted">{formatDateTime(order.createdAt)}</td>
                </tr>
              ))}
            </TableShell>
          )}
        </AdminCard>
      </div>
    </>
  );
}
