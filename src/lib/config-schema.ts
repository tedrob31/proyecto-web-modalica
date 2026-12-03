import { z } from "zod";

export const WEB_PREFIX = "web/";
export const VIDEOS_PREFIX = "web/videos/";
export const CONFIG_KEY = "web/config.json";

export const RESERVED_SLUGS = new Set([
  "api",
  "admin",
  "login",
  "logout",
  "_next",
  "favicon.ico",
  "icon",
  "apple-icon",
  "robots.txt",
  "sitemap.xml",
  "health",
]);

export function isSafeHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function normalizeSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const LandingConfigSchema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio").max(120),
  subtitle: z.string().trim().max(240).default(""),
  activeVideoKey: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || val.startsWith(VIDEOS_PREFIX),
      "La clave de video debe pertenecer a web/videos/"
    )
    .nullable()
    .default(null),
  whatsappLabel: z
    .string()
    .trim()
    .min(1, "El texto del botón es obligatorio")
    .max(80),
  whatsappUrl: z
    .string()
    .trim()
    .refine(isSafeHttpUrl, "La URL de WhatsApp debe comenzar con http:// o https://"),
});

export const ShortLinkSchema = z.object({
  id: z.string().trim().min(1).max(64),
  slug: z
    .string()
    .trim()
    .transform(normalizeSlug)
    .refine((s) => s.length >= 1 && s.length <= 64, "Slug inválido")
    .refine((s) => /^[a-z0-9-]+$/.test(s), "Solo letras minúsculas, números y guiones")
    .refine((s) => !RESERVED_SLUGS.has(s), "Ese slug está reservado por el sistema"),
  label: z.string().trim().max(100).default(""),
  targetUrl: z
    .string()
    .trim()
    .refine(isSafeHttpUrl, "La URL destino debe comenzar con http:// o https://"),
  active: z.boolean().default(true),
  updatedAt: z.string().trim().min(1),
});

export const SiteConfigSchema = z.object({
  landing: LandingConfigSchema,
  shortLinks: z.array(ShortLinkSchema).max(200),
  updatedAt: z.string().trim().min(1),
});

export type LandingConfig = z.infer<typeof LandingConfigSchema>;
export type ShortLink = z.infer<typeof ShortLinkSchema>;
export type SiteConfig = z.infer<typeof SiteConfigSchema>;

export interface VideoAsset {
  key: string;
  fileName: string;
  sizeBytes: number;
  uploadedAt: string;
  publicUrl: string | null;
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  landing: {
    title: "Modalica",
    subtitle: "Mira nuestro video y escríbenos directo por WhatsApp.",
    activeVideoKey: null,
    whatsappLabel: "Ir a WhatsApp",
    whatsappUrl: "https://wa.me/51999999999",
  },
  shortLinks: [
    {
      id: "default-grupo",
      slug: "grupo",
      label: "Grupo de WhatsApp",
      targetUrl: "https://chat.whatsapp.com/",
      active: true,
      updatedAt: "2026-12-03T00:00:00.000Z",
    },
  ],
  updatedAt: "2026-12-03T00:00:00.000Z",
};
