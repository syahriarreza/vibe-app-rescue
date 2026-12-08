"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import StatusBadge from "@/components/StatusBadge";
import { formatMoney } from "@/lib/money";
import type { Invoice } from "@/lib/types";

export default function InvoiceDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const res = await fetch(`/api/invoices/${id}`);
      if (res.status === 401) return router.push("/login");
      if (!res.ok) return setError("Invoice not found");
      setInvoice(await res.json());
    }
    load();
  }, [id, router]);

  async function markAsSent() {
    const res = await fetch(`/api/invoices/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "SENT" }),
    });
    if (res.ok) setInvoice(await res.json());
  }

  async function remove() {
    const res = await fetch(`/api/invoices/${id}`, { method: "DELETE" });
    if (res.ok) router.push("/invoices");
  }

  if (error) return <p className="text-red-600">{error}</p>;
  if (!invoice) return <p className="text-slate-500">Loading...</p>;

  return (
    <div className="rounded-xl border bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/invoices" className="text-sm text-indigo-600 hover:underline">
            ← All invoices
          </Link>
          <h1 className="mt-1 text-2xl font-semibold" data-testid="invoice-number">
            {invoice.number}
          </h1>
          <p className="text-slate-600">
            {invoice.clientName} · {invoice.clientEmail}
          </p>
        </div>
        <div className="text-right">
          <StatusBadge status={invoice.status} />
          <p className="mt-2 text-sm text-slate-600">
            Due {new Date(invoice.dueDate).toLocaleDateString("en-US")}
          </p>
          {invoice.paidAt && (
            <p className="text-sm text-emerald-700">
              Paid {new Date(invoice.paidAt).toLocaleDateString("en-US")}
            </p>
          )}
        </div>
      </div>

      <table className="mt-6 w-full text-left text-sm">
        <thead className="border-b text-slate-600">
          <tr>
            <th className="py-2">Description</th>
            <th className="py-2 text-right">Qty</th>
            <th className="py-2 text-right">Unit price</th>
            <th className="py-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items?.map((item) => (
            <tr key={item.id} className="border-b">
              <td className="py-2">{item.description}</td>
              <td className="py-2 text-right">{item.quantity}</td>
              <td className="py-2 text-right">{formatMoney(item.unitPrice)}</td>
              <td className="py-2 text-right">{formatMoney(item.quantity * item.unitPrice)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-right text-lg">
        Total: <span className="font-semibold" data-testid="invoice-total">{formatMoney(invoice.total)}</span>
      </p>
      {invoice.notes && <p className="mt-4 whitespace-pre-line text-sm text-slate-600">{invoice.notes}</p>}

      <div className="mt-6 flex gap-2 border-t pt-4">
        {invoice.status === "DRAFT" && (
          <button onClick={markAsSent} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500">
            Mark as sent
          </button>
        )}
        <button onClick={remove} className="rounded-md border px-4 py-2 text-sm text-red-600 hover:bg-red-50">
          Delete
        </button>
      </div>
    </div>
  );
}
