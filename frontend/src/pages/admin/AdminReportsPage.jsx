import { useEffect, useMemo, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { adminApi, apiMessage } from "../../services/adminApi.js";
import { formatCompactVnd, formatVnd } from "../../utils/format.js";
import { useAppStore } from "../../store/appStore.js";
import { AdminCard, AdminPageHeader } from "./AdminParts.jsx";

const monthKey = (value) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export default function AdminReportsPage() {
  const pushToast = useAppStore((s) => s.pushToast);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const data = await adminApi.listOrders();
      setOrders(Array.isArray(data) ? data : []);
    } catch (error) {
      setOrders([]);
      pushToast({ type: "error", title: "Kh?ng t?i ???c b?o c?o", message: apiMessage(error, "Kh?ng t?i ???c d? li?u ??n h?ng th?t.") });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const paidOrders = useMemo(() => orders.filter((o) => o.status === "paid"), [orders]);
  const totalRevenue = paidOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0);
  const totalOrders = orders.length;
  const average = paidOrders.length ? Math.round(totalRevenue / paidOrders.length) : 0;

  const byMonth = useMemo(() => {
    const map = new Map();
    for (const o of paidOrders) {
      const k = monthKey(o.createdAt);
      if (!k) continue;
      const cur = map.get(k) || { month: k, revenue: 0, orders: 0 };
      cur.revenue += Number(o.amount || 0);
      cur.orders += 1;
      map.set(k, cur);
    }
    return [...map.values()].sort((a, b) => a.month.localeCompare(b.month));
  }, [paidOrders]);

  const exportReport = () => {
    const rows = [["Th?ng", "Doanh thu", "S? ??n ?? thanh to?n"], ...byMonth.map((i) => [i.month, i.revenue, i.orders])];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "soundpass-bao-cao-thuc.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <AdminPageHeader
        eyebrow="Th?ng k?"
        title="B?o c?o & ph?n t?ch"
        description="D? li?u th?t t? ??n h?ng trong h? th?ng (kh?ng d?ng d? li?u m?u)."
        actions={[
          <button key="refresh" type="button" onClick={load} className="btn btn-secondary btn-sm"><RefreshCw size={14} />L?m m?i</button>,
          <button key="download" type="button" onClick={exportReport} className="btn btn-primary btn-sm" disabled={!byMonth.length}><Download size={14} />Xu?t CSV</button>,
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-4"><p className="text-[12px] text-muted">Doanh thu ?? thu (th?t)</p><p className="mt-2 font-display text-2xl font-extrabold text-ink-900">{formatCompactVnd(totalRevenue)}</p></div>
        <div className="card p-4"><p className="text-[12px] text-muted">T?ng ??n h?ng (th?t)</p><p className="mt-2 font-display text-2xl font-extrabold text-ink-900">{totalOrders.toLocaleString("vi-VN")}</p></div>
        <div className="card p-4"><p className="text-[12px] text-muted">Gi? tr? ??n ?? thanh to?n TB</p><p className="mt-2 font-display text-2xl font-extrabold text-ink-900">{formatVnd(average)}</p></div>
      </div>

      <div className="mt-5">
        <AdminCard title="Doanh thu theo th?ng (??n th?t ?? thanh to?n)" bodyClassName="">
          {loading ? (
            <div className="p-8 text-center text-[13px] text-muted">?ang t?i d? li?u...</div>
          ) : byMonth.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-muted">Ch?a c? ??n h?ng th?t ?? thanh to?n.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-left text-[13px]">
                <thead><tr className="border-b border-line bg-paper/70 text-[11px] uppercase tracking-wide text-muted-2"><th className="px-4 py-2.5 font-semibold">Th?ng</th><th className="px-4 py-2.5 font-semibold">Doanh thu</th><th className="px-4 py-2.5 font-semibold">S? ??n</th><th className="px-4 py-2.5 font-semibold">Trung b?nh/??n</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {byMonth.map((item) => (
                    <tr key={item.month} className="hover:bg-paper/60">
                      <td className="px-4 py-2.5 font-semibold text-ink-900">{item.month}</td>
                      <td className="px-4 py-2.5 font-medium text-ink-900">{formatVnd(item.revenue)}</td>
                      <td className="px-4 py-2.5 text-muted">{item.orders.toLocaleString("vi-VN")}</td>
                      <td className="px-4 py-2.5 text-muted">{formatVnd(Math.round(item.revenue / item.orders))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>
      </div>
    </>
  );
}
