import { useEffect, useState } from "react";
import { Edit2, MapPin, Plus, RefreshCw, Trash2 } from "lucide-react";
import { adminApi, apiMessage } from "../../services/adminApi.js";
import { useAppStore } from "../../store/appStore.js";
import Modal from "../../components/Modal.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import { AdminCard, AdminPageHeader, TableShell } from "./AdminParts.jsx";

const empty = { name: "", shortName: "", region: "" };

export default function AdminLocationsPage() {
  const pushToast = useAppStore((s) => s.pushToast);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try { setRows(await adminApi.listRegions()); }
    catch (e) { pushToast({ type: "error", title: "Không tải được khu vực", message: apiMessage(e) }); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line

  const openCreate = () => { setEditingId(null); setForm(empty); setError(""); setOpen(true); };
  const openEdit = (r) => { setEditingId(r.id); setForm({ name: r.name, shortName: r.shortName || r.name, region: r.region || "" }); setError(""); setOpen(true); };

  const save = async () => {
    if (!form.name.trim()) { setError("Nhập tên khu vực."); return; }
    setSaving(true); setError("");
    try {
      const payload = { name: form.name.trim(), description: form.region.trim() || null };
      if (editingId) {
        const updated = await adminApi.updateRegion(editingId, payload);
        setRows((cur) => cur.map((r) => (r.id === editingId || r.dbId === updated.dbId ? { ...updated, shortName: updated.name } : r)));
        pushToast({ type: "success", title: "Đã cập nhật khu vực", message: updated.name });
      } else {
        const created = await adminApi.createRegion(payload);
        setRows((cur) => [...cur, { ...created, shortName: created.name }]);
        pushToast({ type: "success", title: "Đã thêm khu vực", message: created.name });
      }
      setOpen(false);
    } catch (e) { setError(apiMessage(e)); }
    finally { setSaving(false); }
  };

  const remove = async (row) => {
    if (!window.confirm(`Xóa khu vực "${row.name}"?`)) return;
    try {
      await adminApi.deleteRegion(row.id);
      setRows((cur) => cur.filter((r) => r.id !== row.id));
      pushToast({ type: "success", title: "Đã xóa khu vực", message: row.name });
    } catch (e) { pushToast({ type: "error", title: "Không xóa được", message: apiMessage(e) }); }
  };

  return (
    <>
      <AdminPageHeader
        eyebrow="Cấu hình"
        title="Địa điểm & khu vực"
        description="Dữ liệu khu vực lưu trong database. Thêm/sửa/xóa có hiệu lực ngay."
        actions={[
          <button key="refresh" type="button" onClick={load} className="btn btn-secondary btn-sm"><RefreshCw size={14} />Làm mới</button>,
          <button key="add" type="button" onClick={openCreate} className="btn btn-primary btn-sm"><Plus size={14} />Thêm khu vực</button>,
        ]}
      />

      <AdminCard title={`${rows.length} khu vực`} bodyClassName="">
        {loading ? <div className="p-8 text-center text-[13px] text-muted">Đang tải...</div> : rows.length === 0 ? (
          <div className="p-4"><EmptyState icon={MapPin} title="Chưa có khu vực" description="Thêm khu vực để gắn sự kiện." /></div>
        ) : (
          <TableShell head={["Khu vực", "Slug", "Mô tả", "Số sự kiện", "Thao tác"]}>
            {rows.map((location) => (
              <tr key={location.id} className="hover:bg-paper/60">
                <td className="px-4 py-3"><span className="flex items-center gap-2 font-semibold text-ink-900"><span className="grid h-8 w-8 place-items-center rounded-md bg-ink-900 text-white"><MapPin size={14} /></span>{location.name}</span></td>
                <td className="px-4 py-3 text-muted font-mono text-[12px]">{location.slug || location.id}</td>
                <td className="px-4 py-3 text-muted">{location.region || "—"}</td>
                <td className="px-4 py-3 text-muted">{location.eventCount ?? 0}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-1">
                    <button type="button" onClick={() => openEdit(location)} className="btn btn-ghost btn-sm px-2" aria-label={`Sửa ${location.name}`}><Edit2 size={14} /></button>
                    <button type="button" onClick={() => remove(location)} className="btn btn-ghost btn-sm px-2 text-danger" aria-label={`Xóa ${location.name}`}><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </TableShell>
        )}
      </AdminCard>

      <Modal open={open} title={editingId ? "Chỉnh sửa khu vực" : "Thêm khu vực"} size="sm" onClose={() => setOpen(false)}
        footer={<><button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(false)}>Hủy</button><button type="button" disabled={saving} className="btn btn-primary btn-sm" onClick={save}>{saving ? "Đang lưu..." : "Lưu"}</button></>}>
        <div className="space-y-4">
          <div className="field"><label className="field-label" htmlFor="loc-name">Tên khu vực</label><input id="loc-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="TP. Hồ Chí Minh" /></div>
          <div className="field"><label className="field-label" htmlFor="loc-region">Mô tả / miền</label><input id="loc-region" className="input" value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} placeholder="Miền Nam" /></div>
          {error && <p className="field-error">{error}</p>}
        </div>
      </Modal>
    </>
  );
}
