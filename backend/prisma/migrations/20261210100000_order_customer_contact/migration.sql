ALTER TABLE "Order"
  ADD COLUMN "customerName" TEXT,
  ADD COLUMN "customerEmail" TEXT,
  ADD COLUMN "receiptEmailSentAt" TIMESTAMP(3),
  ADD COLUMN "receiptEmailStatus" TEXT;
