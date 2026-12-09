"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type AdminUser = {
  id: number;
  email: string;
  name: string;
  role: "USER" | "ADMIN";
  companyName: string | null;
  createdAt: string;
  _count: { invoices: number };
};

export default function AdminPage() {
  const router = useRouter();
  const [users, setUsers] = useState<AdminUser[] | null>(null);

  useEffect(() => {
    async function load() {
      // The server checks the session and the admin role; the page holds no secret.
      const res = await fetch("/api/admin/users");
      if (res.status === 401) return router.push("/login");
      if (!res.ok) return router.push("/invoices");
      setUsers(await res.json());
    }
    load();
  }, [router]);

  return (
    <div>
      <h1 className="text-2xl font-semibold">Admin · Users</h1>
      <div className="mt-6 overflow-hidden rounded-xl border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3 text-right">Invoices</th>
            </tr>
          </thead>
          <tbody>
            {users?.map((user) => (
              <tr key={user.id} className="border-t" data-testid="admin-user-row">
                <td className="px-4 py-3">{user.name}</td>
                <td className="px-4 py-3">{user.email}</td>
                <td className="px-4 py-3">{user.companyName ?? "—"}</td>
                <td className="px-4 py-3">{user.role}</td>
                <td className="px-4 py-3 text-right">{user._count.invoices}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
