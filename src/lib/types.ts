export type InvoiceStatus = "DRAFT" | "SENT" | "PAID";

export type InvoiceItem = {
  id: number;
  description: string;
  quantity: number;
  unitPrice: number;
};

export type Invoice = {
  id: number;
  number: string;
  clientName: string;
  clientEmail: string;
  status: InvoiceStatus;
  dueDate: string;
  notes: string | null;
  total: number;
  paidAt: string | null;
  createdAt: string;
  items?: InvoiceItem[];
};
