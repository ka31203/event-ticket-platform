import { useEffect, useMemo, useState } from "react";
import { Edit2, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { adminApi, apiMessage } from "../../services/adminApi.js";
import { formatDate, formatVnd } from "../../utils/format.js";
import { useAppStore } from "../../store/appStore.js";
import Modal from "../../components/Modal.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import { AdminCard, AdminPageHeader, TableShell } from "./AdminParts.jsx";

const emptyForm = { name: "", artist: "", locationId: "", category: "", venue: "", address: "", date: "", time: "19:00", endTime: "22:00", image: "", status: "on-sale" };

const toIso = (date, time) => {
  if (!date) return "";
  return new Date(`${date}T${time || "19:00"}:00`).toISOString();
};

export default function AdminEventsPage() {
  const pushToast = useAppStore((s) => s.pushToast);
  const [rows, setRows] = useState([]);
  const [regions, setRegions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [events, regs, cats] = await Promise.all([adminApi.listEvents(), adminApi.listRegions(), adminApi.listCategories()]);
      setRows(events || []);
      setRegions(regs || []);
      setCategories((cats || []).filter((c) => c.slug !== "all"));
    } catch (e) { pushToast({ type: "error", title: "Không tải được sự kiện", message: apiMessage(e) }); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return rows.filter((event) => {
      const matchQuery = !keyword || `${event.name} ${event.artist} ${event.venue}`.toLowerCase().includes(keyword);
      const matchStatus = statusFilter === "all" || event.status === statusFilter;
      return matchQuery && matchStatus;
    });
  }, [rows, query, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm, locationId: regions[0]?.id || "", category: categories[0]?.slug || "" });
    setFormErrors({});
    setEditorOpen(true);
  };

  const openEdit = (event) => {
    setEditing(event);
    setForm({
      name: event.name || "",
      artist: event.artist || "",
      locationId: event.locationId || "",
      category: event.category || "",
      venue: event.venue || "",
      address: event.address || "",
      date: event.date || "",
      time: event.time || "19:00",
      endTime: event.endTime || "22:00",
      image: event.image || "",
      status: event.status || "on-sale",
    });
    setFormErrors({});
    setEditorOpen(true);
  };

  const save = async () => {
    const errors = {};
    if (!form.name.trim()) errors.name = "Nhập tên sự kiện.";
    if (!form.venue.trim()) errors.venue = "Nhập địa điểm.";
    if (!form.address.trim()) errors.address = "Nhập địa chỉ.";
    if (!form.date) errors.date = "Chọn ngày diễn.";
    if (!form.locationId) errors.locationId = "Chọn khu vực.";
    if (!form.category) errors.category = "Chọn danh mục.";
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setSaving(true);
    try {
      const payload = {
        title: form.name.trim(),
        organizer: form.artist.trim() || "SoundPass",
        regionId: form.locationId,
        categoryId: form.category,
        location: form.venue.trim(),
        address: form.address.trim(),
        startDate: toIso(form.date, form.time),
        endDate: toIso(form.date, form.endTime || form.time),
        imageUrl: form.image.trim() || null,
        status: form.status,
        description: editing?.description?.join?.("\n\n") || "",
      };
      if (editing) {
        const updated = await adminApi.updateEvent(editing.id, payload);
        setRows((cur) => cur.map((r) => (r.id === editing.id || r.dbId === updated.dbId ? updated : r)));
        pushToast({ type: "success", title: "Đã cập nhật sự kiện", message: updated.name });
      } else {
        const created = await adminApi.createEvent(payload);
        setRows((cur) => [created, ...cur]);
        pushToast({ type: "success", title: "Đã tạo sự kiện", message: created.name });
      }
      setEditorOpen(false);
    } catch (e) { pushToast({ type: "error", title: "Không lưu được", message: apiMessage(e) }); }
    finally { setSaving(false); }
  };

  const remove = async (event) => {
    if (!window.confirm(`Xóa sự kiện "${event.name}"?`)) return;
    try {
      await adminApi.deleteEvent(event.id);
      setRows((cur) => cur.filter((r) => r.id !== event.id));
      pushToast({ type: "success", title: "Đã xóa sự kiện", message: event.name });
    } catch (e) { pushToast({ type: "error", title: "Không xóa được", message: apiMessage(e) }); }
  };

  const field = (name, label, props = {}) => (
    <div className="field">
      <label className="field-label" htmlFor={`event-${name}`}>{label}</label>
      <input id={`event-${name}`} className={`input ${formErrors[name] ? "border-danger" : ""}`} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} {...props} />
      {formErrors[name] && <p className="field-error">{formErrors[name]}</p>}
    </div>
  );

  return (
    <>
      <AdminPageHeader
        eyebrow="Quản lý"
        title="Sự kiện"
        description={`${rows.length} sự kiện (dữ liệu thật từ database).`}
        actions={[
          <button key="refresh" type="button" onClick={load} className="btn btn-secondary btn-sm"><RefreshCw size={14} />Làm mới</button>,
          <button key="add" type="button" onClick={openCreate} className="btn btn-primary btn-sm"><Plus size={14} />Tạo sự kiện</button>,
        ]}
      />

      <AdminCard title="Danh sách sự kiện" bodyClassName="">
        <div className="flex flex-wrap gap-2 border-b border-line p-3">
          <div className="relative min-w-[220px] flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-2" />
            <input className="input h-9 pl-9" placeholder="Tìm tên sự kiện, nghệ sĩ, địa điểm..." value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <select className="select h-9 w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Lọc trạng thái">
            <option value="all">Mọi trạng thái</option>
            <option value="on-sale">Đang mở bán</option>
            <option value="draft">Bản nháp</option>
            <option value="ended">Đã kết thúc</option>
            <option value="cancelled">Đã hủy</option>
          </select>
        </div>

        {loading ? <div className="p-8 text-center text-[13px] text-muted">Đang tải...</div> : filtered.length === 0 ? (
          <div className="p-4"><EmptyState icon={Search} title="Không có sự kiện phù hợp" description="Thử đổi từ khóa hoặc tạo sự kiện mới." /></div>
        ) : (
          <TableShell head={["Sự kiện", "Khu vực", "Ngày diễn", "Giá từ", "Vé còn", "Trạng thái", "Thao tác"]}>
            {filtered.map((event) => {
              const region = regions.find((r) => r.id === event.locationId);
              const remaining = (event.ticketTypes || []).reduce((s, t) => s + Math.max(0, (t.total || 0) - (t.sold || 0)), 0);
              return (
                <tr key={event.id} className="hover:bg-paper/60">
                  <td className="px-4 py-3"><p className="font-semibold text-ink-900">{event.name}</p><p className="mt-0.5 max-w-[220px] truncate text-[11px] text-muted">{event.artist || event.venue}</p></td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{region?.name || event.locationId || "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDate(event.date)} · {event.time}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-ink-900">{formatVnd(event.priceFrom || 0)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{remaining.toLocaleString("vi-VN")}</td>
                  <td className="whitespace-nowrap px-4 py-3"><StatusBadge status={event.status} /></td>
                  <td className="px-4 py-3"><div className="flex gap-1">
                    <button type="button" onClick={() => openEdit(event)} className="btn btn-ghost btn-sm px-2" aria-label={`Sửa ${event.name}`}><Edit2 size={14} /></button>
                    <button type="button" onClick={() => remove(event)} className="btn btn-ghost btn-sm px-2 text-danger hover:bg-danger-soft" aria-label={`Xóa ${event.name}`}><Trash2 size={14} /></button>
                  </div></td>
                </tr>
              );
            })}
          </TableShell>
        )}
      </AdminCard>

      <Modal open={editorOpen} title={editing ? "Chỉnh sửa sự kiện" : "Tạo sự kiện mới"} description="Lưu sẽ cập nhật database ngay." size="lg" onClose={() => setEditorOpen(false)}
        footer={<><button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditorOpen(false)}>Hủy</button><button type="button" disabled={saving} className="btn btn-primary btn-sm" onClick={save}>{saving ? "Đang lưu..." : "Lưu sự kiện"}</button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">{field("name", "Tên sự kiện *")}</div>
          <div className="sm:col-span-2">{field("artist", "Nghệ sĩ / đơn vị tổ chức")}</div>
          <div className="field">
            <label className="field-label" htmlFor="event-locationId">Khu vực *</label>
            <select id="event-locationId" className={`select ${formErrors.locationId ? "border-danger" : ""}`} value={form.locationId} onChange={(e) => setForm({ ...form, locationId: e.target.value })}>
              <option value="">Chọn khu vực</option>
              {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            {formErrors.locationId && <p className="field-error">{formErrors.locationId}</p>}
          </div>
          <div className="field">
            <label className="field-label" htmlFor="event-category">Danh mục *</label>
            <select id="event-category" className={`select ${formErrors.category ? "border-danger" : ""}`} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="">Chọn danh mục</option>
              {categories.map((c) => <option key={c.id} value={c.slug || c.id}>{c.name}</option>)}
            </select>
            {formErrors.category && <p className="field-error">{formErrors.category}</p>}
          </div>
          <div className="sm:col-span-2">{field("venue", "Địa điểm tổ chức *")}</div>
          <div className="sm:col-span-2">{field("address", "Địa chỉ *")}</div>
          <div>{field("date", "Ngày diễn *", { type: "date" })}</div>
          <div>{field("time", "Giờ bắt đầu", { type: "time" })}</div>
          <div>{field("endTime", "Giờ kết thúc", { type: "time" })}</div>
          <div className="field">
            <label className="field-label" htmlFor="event-status">Trạng thái</label>
            <select id="event-status" className="select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="on-sale">Đang mở bán</option>
              <option value="draft">Bản nháp</option>
              <option value="ended">Đã kết thúc</option>
              <option value="cancelled">Đã hủy</option>
            </select>
          </div>
          <div className="sm:col-span-2">{field("image", "URL ảnh (tùy chọn)", { placeholder: "https://..." })}</div>
        </div>
      </Modal>
    </>
  );
}
