"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Me = { id: number; name: string; email: string; role: "USER" | "ADMIN" };

export default function NavBar() {
  const [me, setMe] = useState<Me | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then(setMe)
      .catch(() => setMe(null));
  }, [pathname]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setMe(null);
    router.push("/login");
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="text-lg font-semibold text-indigo-600">
          {process.env.NEXT_PUBLIC_APP_NAME ?? "Invoice Tracker"}
        </Link>
        {me ? (
          <div className="flex items-center gap-4 text-sm">
            <Link href="/invoices" className="hover:text-indigo-600">
              Invoices
            </Link>
            {me.role === "ADMIN" && (
              <Link href="/admin" className="hover:text-indigo-600">
                Admin
              </Link>
            )}
            <span className="text-slate-500" data-testid="current-user">
              {me.email}
            </span>
            <button onClick={logout} className="rounded-md border px-3 py-1 hover:bg-slate-50">
              Log out
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-4 text-sm">
            <Link href="/login" className="hover:text-indigo-600">
              Log in
            </Link>
            <Link
              href="/register"
              className="rounded-md bg-indigo-600 px-3 py-1 text-white hover:bg-indigo-500"
            >
              Sign up
            </Link>
          </div>
        )}
      </nav>
    </header>
  );
}
