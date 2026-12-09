-- Money becomes exact decimal (F-12). Existing float values are rounded to whole cents.
ALTER TABLE "Invoice"
    ALTER COLUMN "total" SET DATA TYPE DECIMAL(12,2) USING round("total"::numeric, 2);

ALTER TABLE "InvoiceItem"
    ALTER COLUMN "quantity" SET DATA TYPE DECIMAL(10,2) USING round("quantity"::numeric, 2),
    ALTER COLUMN "unitPrice" SET DATA TYPE DECIMAL(12,2) USING round("unitPrice"::numeric, 2);
