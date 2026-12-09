-- Per-user invoice counter (F-13), started after the highest number each user already has.
ALTER TABLE "User" ADD COLUMN "lastInvoiceNumber" INTEGER NOT NULL DEFAULT 0;

UPDATE "User" u
SET "lastInvoiceNumber" = COALESCE((
    SELECT max(substring(i."number" FROM 5)::integer)
    FROM "Invoice" i
    WHERE i."userId" = u."id" AND i."number" ~ '^INV-[0-9]+$'
), 0);
