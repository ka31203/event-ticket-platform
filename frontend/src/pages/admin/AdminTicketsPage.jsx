import { useEffect, useMemo, useState } from "react";
import { Edit2, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { adminApi, apiMessage } from "../../services/adminApi.js";
import { formatVnd } from "../../utils/format.js";
import { useAppStore } from "../../store/appStore.js";
import Modal from "../../components/Modal.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import { AdminCard, AdminPageHeader, TableShell } from "./AdminParts.jsx";

const empty = { eventId: "", name: "", description: "", price: "", quantity: "", sold: "0", status: "ACTIVE" };

export default function AdminTicketsPage() {
  const pushToast = useAppStore((s) => s.pushToast);
  const [rows, setRows] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [eventFilter, setEventFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const [tickets, evs] = await Promise.all([adminApi.listTicketTypes(), adminApi.listEvents()]);
      setRows(tickets || []);
      setEvents(evs || []);
    } catch (e) { pushToast({ type: "error", title: "Không tải được vé", message: apiMessage(e) }); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return rows.filter((r) => {
      const matchQuery = !keyword || `${r.name} ${r.eventName} ${r.description || ""}`.toLowerCase().includes(keyword);
      const matchEvent = eventFilter === "all" || r.eventId === eventFilter;
      return matchQuery && matchEvent;
    });
  }, [rows, query, eventFilter]);

  const openCreate = () => { setEditing(null); setForm({ ...empty, eventId: events[0]?.id || "" }); setError(""); setOpen(true); };
  const openEdit = (r) => { setEditing(r); setForm({ eventId: r.eventId, name: r.name || "", description: r.description || "", price: String(r.price ?? ""), quantity: String(r.total ?? ""), sold: String(r.sold ?? 0), status: r.status || "ACTIVE" }); setError(""); setOpen(true); };

  const save = async () => {
    if (!form.eventId) return setError("Chọn sự kiện.");
    if (!form.name.trim()) return setError("Nhập tên loại vé.");
    if (form.price === "" || Number(form.price) < 0) return setError("Giá vé không hợp lệ.");
    if (form.quantity === "" || Number(form.quantity) < 0) return setError("Số lượng không hợp lệ.");
    setSaving(true); setError("");
    try {
      const payload = { eventId: form.eventId, name: form.name.trim(), description: form.description.trim() || null, price: Number(form.price), quantity: Number(form.quantity), sold: Number(form.sold || 0), status: form.status };
      if (editing) {
        const updated = await adminApi.updateTicketType(editing.id, { name: payload.name, description: payload.description, price: payload.price, quantity: payload.quantity, sold: payload.sold, status: payload.status });
        setRows((cur) => cur.map((r) => (r.id === editing.id ? updated : r)));
        pushToast({ type: "success", title: "Đã cập nhật vé", message: updated.name });
      } else {
        const created = await adminApi.createTicketType(payload);
        setRows((cur) => [created, ...cur]);
        pushToast({ type: "success", title: "Đã tạo loại vé", message: created.name });
      }
      setOpen(false);
    } catch (e) { setError(apiMessage(e)); }
    finally { setSaving(false); }
  };

  const remove = async (row) => {
    if (!window.confirm(`Xóa loại vé "${row.name}"?`)) return;
    try {
      await adminApi.deleteTicketType(row.id);
      setRows((cur) => cur.filter((r) => r.id !== row.id));
      pushToast({ type: "success", title: "Đã xóa loại vé", message: row.name });
    } catch (e) { pushToast({ type: "error", title: "Không xóa được", message: apiMessage(e) }); }
  };

  const totalTickets = filtered.reduce((sum, t) => sum + Number(t.total || 0), 0);
  const soldTickets = filtered.reduce((sum, t) => sum + Number(t.sold || 0), 0);

  return (
    <>
      <AdminPageHeader
        eyebrow="Kho vé"
        title="Quản lý vé"
        description="Thêm/sửa/xóa loại vé lưu trực tiếp vào database."
        actions={[
          <button key="refresh" type="button" onClick={load} className="btn btn-secondary btn-sm"><RefreshCw size={14} />Làm mới</button>,
          <button key="add" type="button" onClick={openCreate} className="btn btn-primary btn-sm"><Plus size={14} />Thêm loại vé</button>,
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-4"><p className="text-[12px] text-muted">Tổng vé (đang lọc)</p><p className="mt-2 font-display text-2xl font-extrabold text-ink-900">{totalTickets.toLocaleString("vi-VN")}</p></div>
        <div className="card p-4"><p className="text-[12px] text-muted">Đã bán</p><p className="mt-2 font-display text-2xl font-extrabold text-ink-900">{soldTickets.toLocaleString("vi-VN")}</p></div>
        <div className="card p-4"><p className="text-[12px] text-muted">Còn lại</p><p className="mt-2 font-display text-2xl font-extrabold text-ink-900">{Math.max(0, totalTickets - soldTickets).toLocaleString("vi-VN")}</p></div>
      </div>

      <div className="mt-5">
        <AdminCard title="Danh sách loại vé" bodyClassName="">
          <div className="flex flex-wrap gap-2 border-b border-line p-3">
            <div className="relative min-w-[220px] flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-2" />
              <input className="input h-9 pl-9" placeholder="Tìm vé, sự kiện..." value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <select className="select h-9 w-auto" value={eventFilter} onChange={(e) => setEventFilter(e.target.value)} aria-label="Lọc sự kiện">
              <option value="all">Tất cả sự kiện</option>
              {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
            </select>
          </div>

          {loading ? <div className="p-8 text-center text-[13px] text-muted">Đang tải...</div> : filtered.length === 0 ? (
            <div className="p-4"><EmptyState icon={Search} title="Không có loại vé" description="Thêm loại vé cho sự kiện." /></div>
          ) : (
            <TableShell head={["Sự kiện", "Loại vé", "Giá", "Đã bán / Tổng", "Trạng thái", "Thao tác"]}>
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-paper/60">
                  <td className="px-4 py-3 text-[13px] text-ink-900">{r.eventName || r.eventId}</td>
                  <td className="px-4 py-3"><p className="font-semibold text-ink-900">{r.name}</p>{r.description ? <p className="text-[11px] text-muted">{r.description}</p> : null}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-ink-900">{formatVnd(r.price)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{Number(r.sold || 0).toLocaleString("vi-VN")} / {Number(r.total || 0).toLocaleString("vi-VN")}</td>
                  <td className="whitespace-nowrap px-4 py-3"><span className={`badge ${r.status === "ACTIVE" ? "badge-success" : r.status === "SOLD_OUT" ? "badge-danger" : "badge-neutral"}`}>{r.status}</span></td>
                  <td className="px-4 py-3"><div className="flex gap-1">
                    <button type="button" onClick={() => openEdit(r)} className="btn btn-ghost btn-sm px-2" aria-label={`Sửa ${r.name}`}><Edit2 size={14} /></button>
                    <button type="button" onClick={() => remove(r)} className="btn btn-ghost btn-sm px-2 text-danger" aria-label={`Xóa ${r.name}`}><Trash2 size={14} /></button>
                  </div></td>
                </tr>
              ))}
            </TableShell>
          )}
        </AdminCard>
      </div>

      <Modal open={open} title={editing ? "Chỉnh sửa loại vé" : "Thêm loại vé"} size="md" onClose={() => setOpen(false)}
        footer={<><button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(false)}>Hủy</button><button type="button" disabled={saving} className="btn btn-primary btn-sm" onClick={save}>{saving ? "Đang lưu..." : "Lưu"}</button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="field sm:col-span-2">
            <label className="field-label" htmlFor="ticket-event">Sự kiện *</label>
            <select id="ticket-event" className="select" value={form.eventId} onChange={(e) => setForm({ ...form, eventId: e.target.value })} disabled={!!editing}>
              <option value="">Chọn sự kiện</option>
              {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
            </select>
          </div>
          <div className="field sm:col-span-2"><label className="field-label" htmlFor="ticket-name">Tên loại vé *</label><input id="ticket-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="field sm:col-span-2"><label className="field-label" htmlFor="ticket-desc">Mô tả</label><input id="ticket-desc" className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="field"><label className="field-label" htmlFor="ticket-price">Giá (VND) *</label><input id="ticket-price" type="number" min="0" className="input" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
          <div className="field"><label className="field-label" htmlFor="ticket-qty">Tổng số lượng *</label><input id="ticket-qty" type="number" min="0" className="input" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>
          <div className="field"><label className="field-label" htmlFor="ticket-sold">Đã bán</label><input id="ticket-sold" type="number" min="0" className="input" value={form.sold} onChange={(e) => setForm({ ...form, sold: e.target.value })} /></div>
          <div className="field"><label className="field-label" htmlFor="ticket-status">Trạng thái</label><select id="ticket-status" className="select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option><option value="SOLD_OUT">SOLD_OUT</option></select></div>
          {error && <p className="field-error sm:col-span-2">{error}</p>}
        </div>
      </Modal>
    </>
  );
}
