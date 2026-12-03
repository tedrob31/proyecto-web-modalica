import { NextRequest, NextResponse } from "next/server";
import { normalizeSlug, RESERVED_SLUGS } from "@/lib/config-schema";
import { getCachedSiteConfig } from "@/lib/site-config";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug: rawSlug } = await context.params;
  const slug = normalizeSlug(rawSlug);

  if (!slug || RESERVED_SLUGS.has(slug)) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const config = await getCachedSiteConfig();
  const match = config.shortLinks.find(
    (item) => item.active && item.slug.toLowerCase() === slug
  );

  if (!match) {
    return new NextResponse(
      `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Enlace no encontrado — Modalica</title><style>body{font-family:system-ui,-apple-system,sans-serif;background:#fff;color:#111827;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px;text-align:center}a{display:inline-block;margin-top:16px;padding:10px 20px;border-radius:9999px;background:#111827;color:#fff;text-decoration:none;font-size:14px;font-weight:600}</style></head><body><div><h1 style="font-size:22px;margin:0 0 8px">Enlace no disponible</h1><p style="color:#6b7280;margin:0;font-size:14px">Este enlace corto no existe o fue desactivado.</p><a href="/">Ir a Modalica</a></div></body></html>`,
      {
        status: 404,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  }

  return NextResponse.redirect(match.targetUrl, {
    status: 307,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}
