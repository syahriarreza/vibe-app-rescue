import { Suspense } from "react";
import InvoiceDetail from "@/components/InvoiceDetail";

export default function InvoiceDetailPage() {
  return (
    <Suspense fallback={<p className="text-slate-500">Loading...</p>}>
      <InvoiceDetail />
    </Suspense>
  );
}
