import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { calculateTotal } from "../src/lib/money";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const day = 24 * 60 * 60 * 1000;

const users = [
  {
    email: "admin@example.com",
    name: "Ada Admin",
    password: "admin-demo-pass",
    role: "ADMIN" as const,
    companyName: "Invoice Tracker",
    invoices: [],
  },
  {
    email: "alice@example.com",
    name: "Alice Moreno",
    password: "alice-demo-pass",
    role: "USER" as const,
    companyName: "Moreno Design Studio",
    invoices: [
      {
        number: "INV-0001",
        clientName: "Northwind Traders",
        clientEmail: "billing@northwind.example",
        status: "PAID" as const,
        dueInDays: -20,
        items: [
          { description: "Brand identity package", quantity: 1, unitPrice: 2400 },
          { description: "Business card design", quantity: 2, unitPrice: 150 },
        ],
      },
      {
        number: "INV-0002",
        clientName: "Contoso Coffee",
        clientEmail: "accounts@contoso.example",
        status: "SENT" as const,
        dueInDays: 14,
        items: [{ description: "Landing page design", quantity: 1, unitPrice: 1800 }],
      },
      {
        number: "INV-0003",
        clientName: "Fabrikam Fitness",
        clientEmail: "finance@fabrikam.example",
        status: "DRAFT" as const,
        dueInDays: 30,
        items: [{ description: "Social media templates", quantity: 12, unitPrice: 45 }],
      },
    ],
  },
  {
    email: "bob@example.com",
    name: "Bob Okafor",
    password: "bob-demo-pass",
    role: "USER" as const,
    companyName: "Okafor Plumbing",
    invoices: [
      {
        number: "INV-0001",
        clientName: "Lakeside Apartments",
        clientEmail: "manager@lakeside.example",
        status: "SENT" as const,
        dueInDays: 7,
        items: [
          { description: "Emergency pipe repair", quantity: 3, unitPrice: 95 },
          { description: "Replacement valve", quantity: 2, unitPrice: 38.5 },
        ],
      },
      {
        number: "INV-0002",
        clientName: "Greenfield School",
        clientEmail: "office@greenfield.example",
        status: "DRAFT" as const,
        dueInDays: 21,
        items: [{ description: "Annual boiler service", quantity: 1, unitPrice: 640 }],
      },
    ],
  },
];

async function main() {
  for (const { password, invoices, ...profile } of users) {
    const user = await prisma.user.upsert({
      where: { email: profile.email },
      update: {},
      create: {
        ...profile,
        passwordHash: await bcrypt.hash(password, 10),
        lastInvoiceNumber: invoices.length,
      },
    });

    for (const { dueInDays, items, ...invoice } of invoices) {
      const total = calculateTotal(items);
      await prisma.invoice.upsert({
        where: { userId_number: { userId: user.id, number: invoice.number } },
        update: {},
        create: {
          ...invoice,
          total,
          dueDate: new Date(Date.now() + dueInDays * day),
          paidAt: invoice.status === "PAID" ? new Date(Date.now() - 25 * day) : null,
          userId: user.id,
          items: { create: items },
        },
      });
    }
  }
  console.log(`Seeded ${users.length} users`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
