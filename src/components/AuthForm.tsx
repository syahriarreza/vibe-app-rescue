"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { describeError } from "@/lib/describe-error";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const isRegister = mode === "register";

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const form = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(describeError(data));
      return;
    }
    router.push("/invoices");
  }

  return (
    <div className="mx-auto max-w-sm rounded-xl border bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-semibold">{isRegister ? "Create your account" : "Welcome back"}</h1>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        {isRegister && (
          <>
            <Field label="Full name" name="name" required />
            <Field label="Company (optional)" name="companyName" />
          </>
        )}
        <Field label="Email" name="email" type="email" required />
        <Field label="Password" name="password" type="password" required minLength={isRegister ? 12 : undefined} />
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-indigo-600 py-2 font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
        >
          {loading ? "Please wait..." : isRegister ? "Sign up" : "Log in"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-600">
        {isRegister ? (
          <>
            Already have an account? <Link href="/login" className="text-indigo-600">Log in</Link>
          </>
        ) : (
          <>
            No account yet? <Link href="/register" className="text-indigo-600">Sign up</Link>
          </>
        )}
      </p>
    </div>
  );
}

function Field(props: { label: string; name: string; type?: string; required?: boolean; minLength?: number }) {
  return (
    <label className="block text-sm">
      <span className="font-medium">{props.label}</span>
      <input
        name={props.name}
        type={props.type ?? "text"}
        required={props.required}
        minLength={props.minLength}
        className="mt-1 w-full rounded-md border px-3 py-2 focus:border-indigo-500 focus:outline-none"
      />
    </label>
  );
}
