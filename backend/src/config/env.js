import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";

// Workspace scripts run from the repository root, so load backend/.env explicitly.
dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must contain at least 32 characters"),
  JWT_EXPIRES_IN: z.string().default("1d"),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_URL: z.string().default("http://localhost:5173"),
  // Chatbot RAG. Không bắt buộc: thiếu key thì vẫn trả lời từ dữ liệu sự kiện.
  GEMINI_API_KEY: z.string().trim().optional(),
  GEMINI_MODEL: z.string().trim().default("gemini-2.5-flash"),
  MOMO_ENV: z.enum(["sandbox", "production"]).default("sandbox"),
  MOMO_PARTNER_CODE: z.string().trim().optional(),
  MOMO_ACCESS_KEY: z.string().trim().optional(),
  MOMO_SECRET_KEY: z.string().trim().optional(),
  MOMO_PARTNER_NAME: z.string().trim().default("SoundPass"),
  MOMO_STORE_ID: z.string().trim().default("SoundPass"),
  MOMO_REDIRECT_URL: z.string().url().optional(),
  MOMO_IPN_URL: z.string().url().optional(),
  SEPAY_WEBHOOK_API_KEY: z.string().trim().optional(),
  MBANK_ACCOUNT_NUMBER: z.string().trim().optional(),
  MBANK_ACCOUNT_NAME: z.string().trim().optional(),
  RESEND_API_KEY: z.string().trim().optional(),
  RESEND_API_BLAI: z.string().trim().optional(),
  SMTP_HOST: z.string().trim().optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_USER: z.string().trim().optional(),
  SMTP_PASS: z.string().trim().optional(),
  MAIL_FROM: z.string().trim().optional(),
  SUPPORT_EMAIL: z.string().trim().email().or(z.literal("")).optional(),
  PASSWORD_RESET_URL: z.string().url().default("http://localhost:5173/reset-password"),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

// Cho phép nhiều origin trong development (5173 và 5174).
export const clientOrigins = env.CLIENT_URL.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
