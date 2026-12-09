"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { describeError } from "@/lib/describe-error";
import { calculateTotal, formatMoney, type LineItemInput } from "@/lib/money";

const emptyItem: LineItemInput = { description: "", quantity: 1, unitPrice: 0 };

export default function NewInvoicePage() {
  const router = useRouter();
  const [items, setItems] = useState<LineItemInput[]>([{ ...emptyItem }]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function updateItem(index: number, patch: Partial<LineItemInput>) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientName: form.get("clientName"),
        clientEmail: form.get("clientEmail"),
        dueDate: form.get("dueDate"),
        notes: form.get("notes") || null,
        items,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(describeError(data));
      return;
    }
    const invoice = await res.json();
    router.push(`/invoices/${invoice.id}`);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6 rounded-xl border bg-white p-6">
      <h1 className="text-2xl font-semibold">New invoice</h1>

      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="Client name" name="clientName" required />
        <Input label="Client email" name="clientEmail" type="email" required />
        <Input label="Due date" name="dueDate" type="date" required />
      </div>

      <div>
        <h2 className="font-medium">Line items</h2>
        <div className="mt-2 space-y-2">
          {items.map((item, index) => (
            <div key={index} className="grid grid-cols-12 gap-2" data-testid="line-item">
              <input
                aria-label="Description"
                placeholder="Description"
                required
                value={item.description}
                onChange={(e) => updateItem(index, { description: e.target.value })}
                className="col-span-6 rounded-md border px-3 py-2 text-sm"
              />
              <input
                aria-label="Quantity"
                type="number"
                min={1}
                step={1}
                required
                value={item.quantity}
                onChange={(e) => updateItem(index, { quantity: Number(e.target.value) })}
                className="col-span-2 rounded-md border px-3 py-2 text-sm"
              />
              <input
                aria-label="Unit price"
                type="number"
                min={0}
                step={0.01}
                required
                value={item.unitPrice}
                onChange={(e) => updateItem(index, { unitPrice: Number(e.target.value) })}
                className="col-span-3 rounded-md border px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                disabled={items.length === 1}
                className="col-span-1 rounded-md border text-sm text-slate-500 disabled:opacity-40"
                aria-label="Remove item"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setItems((prev) => [...prev, { ...emptyItem }])}
          className="mt-2 text-sm text-indigo-600 hover:underline"
        >
          + Add item
        </button>
      </div>

      <label className="block text-sm">
        <span className="font-medium">Notes</span>
        <textarea name="notes" rows={3} className="mt-1 w-full rounded-md border px-3 py-2" />
      </label>

      <div className="flex items-center justify-between border-t pt-4">
        <p className="text-lg">
          Total: <span className="font-semibold" data-testid="form-total">{formatMoney(calculateTotal(items))}</span>
        </p>
        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-indigo-600 px-5 py-2 font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
        >
          {saving ? "Saving..." : "Create invoice"}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </form>
  );
}

function Input(props: { label: string; name: string; type?: string; required?: boolean }) {
  return (
    <label className="block text-sm">
      <span className="font-medium">{props.label}</span>
      <input
        name={props.name}
        type={props.type ?? "text"}
        required={props.required}
        className="mt-1 w-full rounded-md border px-3 py-2"
      />
    </label>
  );
}
