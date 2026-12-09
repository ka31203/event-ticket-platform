import { Bot } from "lucide-react";
import EmptyState from "../../components/EmptyState.jsx";
import { AdminCard, AdminPageHeader } from "./AdminParts.jsx";

export default function AdminChatbotPage() {
  return (
    <>
      <AdminPageHeader
        eyebrow="AI h? tr?"
        title="Nh?t k? chatbot"
        description="Ch?a c? ngu?n d? li?u th?t cho nh?t k? chatbot. D? li?u m?u ?? ???c g? b?."
      />
      <AdminCard title="Cu?c h?i tho?i" bodyClassName="">
        <div className="p-4">
          <EmptyState icon={Bot} title="Ch?a c? d? li?u h?i tho?i th?t" description="Khi c? log th?t t? h? th?ng, trang n?y s? hi?n th? t?i ??y." />
        </div>
      </AdminCard>
    </>
  );
}
