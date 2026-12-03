import { NextRequest, NextResponse } from "next/server";
import { normalizeSlug, RESERVED_SLUGS } from "@/lib/config-schema";
import { getCachedSiteConfig } from "@/lib/site-config";
import {
  isAndroidUserAgent,
  isInAppBrowser,
  parseWhatsAppLink,
  ParsedWhatsAppLink,
} from "@/lib/whatsapp-links";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildWhatsAppBridgeHtml(
  wa: ParsedWhatsAppLink,
  label: string,
  isAndroid: boolean
): string {
  const launchUrl = isAndroid ? wa.androidIntentUrl : wa.nativeUrl;
  const titleText = label || (wa.kind === "group" ? "Grupo de WhatsApp" : "Chat de WhatsApp");
  const subtitleText =
    wa.kind === "group"
      ? "Toca el botón para abrir la invitación directamente en WhatsApp."
      : "Toca el botón para iniciar el chat directamente en WhatsApp.";

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(titleText)} — Modalica</title>
  <style>
    *{box-sizing:border-box}
    body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#fff;color:#111827;margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px}
    .card{width:100%;max-width:380px;border:1px solid #e5e7eb;border-radius:24px;padding:28px 24px;text-align:center;box-shadow:0 20px 50px -24px rgba(0,0,0,.15)}
    .badge{display:inline-flex;align-items:center;justify-content:center;width:52px;height:52px;border-radius:9999px;background:#ecfdf5;color:#16a34a;margin:0 auto 14px}
    h1{font-size:20px;margin:0 0 8px;font-weight:700;color:#0a0a0a}
    p{font-size:14px;line-height:1.5;color:#6b7280;margin:0}
    .btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin-top:20px;padding:14px 20px;border-radius:9999px;background:#25D366;color:#fff;font-size:15px;font-weight:600;text-decoration:none;border:0;cursor:pointer;box-shadow:0 12px 24px -8px rgba(37,211,102,.55)}
    .btn-sec{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;margin-top:10px;padding:11px 16px;border-radius:9999px;background:#fff;color:#111827;font-size:13px;font-weight:600;text-decoration:none;border:1px solid #e5e7eb;cursor:pointer}
    .tip{margin-top:18px;padding:12px 14px;border-radius:14px;background:#f9fafb;border:1px solid #f3f4f6;font-size:12px;line-height:1.45;color:#4b5563;text-align:left}
  </style>
</head>
<body>
  <main class="card">
    <div class="badge" aria-hidden="true">
      <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.531.078-1.203.109-1.938-.125-.453-.141-1.031-.328-1.766-.641-3.109-1.344-5.141-4.484-5.297-4.688-.156-.203-1.266-1.688-1.266-3.219s.797-2.281 1.078-2.594c.281-.313.609-.391.813-.391.203 0 .406 0 .594.016.188.016.438-.078.688.531.25.609.859 2.109.938 2.266.078.156.125.344.031.547-.094.203-.156.328-.313.5-.156.172-.328.391-.469.531-.156.156-.328.328-.141.641.188.313.844 1.391 1.813 2.25 1.25 1.109 2.297 1.453 2.609 1.609.313.156.5.125.688-.078.188-.203.797-.938 1.016-1.25.219-.313.422-.266.719-.156.297.109 1.875.891 2.203 1.047.328.156.547.234.625.375.078.141.078.813-.172 1.516z"/></svg>
    </div>
    <h1>${escapeHtml(titleText)}</h1>
    <p>${escapeHtml(subtitleText)}</p>
    <a id="open-wa" class="btn" href="${escapeHtml(launchUrl)}">Abrir en WhatsApp</a>
    <button id="copy-wa" type="button" class="btn-sec">Copiar enlace</button>
    <div class="tip">
      <strong>¿Abrió WhatsApp vacío o no responde?</strong><br />
      Toca los <strong>3 puntos (⋯)</strong> arriba a la derecha y elige <strong>Abrir en el navegador</strong>.
    </div>
  </main>
  <script>
    (function () {
      var launchUrl = ${JSON.stringify(launchUrl).replace(/</g, "\\u003c")};
      var originalUrl = ${JSON.stringify(wa.originalUrl).replace(/</g, "\\u003c")};
      setTimeout(function () {
        window.location.href = launchUrl;
      }, 150);
      var copyBtn = document.getElementById("copy-wa");
      if (copyBtn) {
        copyBtn.addEventListener("click", function () {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(originalUrl).then(function () {
              copyBtn.textContent = "Enlace copiado";
            }).catch(function () {});
          }
        });
      }
    })();
  </script>
</body>
</html>`;
}

export async function GET(
  request: NextRequest,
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

  const userAgent = request.headers.get("user-agent") || "";
  if (isInAppBrowser(userAgent)) {
    const parsedWa = parseWhatsAppLink(match.targetUrl);
    if (parsedWa) {
      const html = buildWhatsAppBridgeHtml(
        parsedWa,
        match.label,
        isAndroidUserAgent(userAgent)
      );
      return new NextResponse(html, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store, no-cache, must-revalidate",
          Vary: "User-Agent",
        },
      });
    }
  }

  return NextResponse.redirect(match.targetUrl, {
    status: 307,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Vary: "User-Agent",
    },
  });
}
