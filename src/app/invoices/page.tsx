"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import StatusBadge from "@/components/StatusBadge";
import { formatMoney } from "@/lib/money";
import type { Invoice } from "@/lib/types";

export default function InvoicesPage() {
  const router = useRouter();
  const [invoices, setInvoices] = useState<Invoice[] | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const timeout = setTimeout(async () => {
      const url = query ? `/api/invoices?q=${encodeURIComponent(query)}` : "/api/invoices";
      const res = await fetch(url);
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      setInvoices(await res.json());
    }, 250);
    return () => clearTimeout(timeout);
  }, [query, router]);

  const outstanding = (invoices ?? [])
    .filter((i) => i.status !== "PAID")
    .reduce((sum, i) => sum + i.total, 0);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Invoices</h1>
          <p className="text-sm text-slate-600">
            Outstanding: <span className="font-medium">{formatMoney(outstanding)}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <input
            type="search"
            placeholder="Search client or number"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-64 rounded-md border px-3 py-2 text-sm"
          />
          <Link
            href="/invoices/new"
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            New invoice
          </Link>
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-xl border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3">Number</th>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">Due</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {invoices === null && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  Loading...
                </td>
              </tr>
            )}
            {invoices?.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  No invoices yet.
                </td>
              </tr>
            )}
            {invoices?.map((invoice) => (
              <tr key={invoice.id} className="border-t hover:bg-slate-50" data-testid="invoice-row">
                <td className="px-4 py-3 font-medium">
                  <Link href={`/invoices/${invoice.id}`} className="text-indigo-600 hover:underline">
                    {invoice.number}
                  </Link>
                </td>
                <td className="px-4 py-3">{invoice.clientName}</td>
                <td className="px-4 py-3">{new Date(invoice.dueDate).toLocaleDateString("en-US")}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={invoice.status} />
                </td>
                <td className="px-4 py-3 text-right">{formatMoney(invoice.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
