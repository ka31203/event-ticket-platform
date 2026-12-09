import AdminAccountManager from "./AdminAccountManager.jsx";

export default function AdminUsersPage() {
  return (
    <AdminAccountManager
      resource="accounts"
      eyebrow="H? th?ng"
      title="Ng??i d?ng"
      description="D? li?u t?i kho?n th?t t? h? th?ng (kh?ng d?ng d? li?u m?u)."
      allowRoleChange
    />
  );
}
