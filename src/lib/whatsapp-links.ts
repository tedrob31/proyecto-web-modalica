export interface ParsedWhatsAppLink {
  kind: "group" | "chat";
  originalUrl: string;
  nativeUrl: string;
  androidIntentUrl: string;
}

export function isInAppBrowser(userAgent: string): boolean {
  return /tiktok|bytedancewebview|musical_ly|trill|aweme|instagram|fban|fbav|fb_iab|snapchat/i.test(
    userAgent
  );
}

export function isAndroidUserAgent(userAgent: string): boolean {
  return /android/i.test(userAgent);
}

export function parseWhatsAppLink(rawUrl: string): ParsedWhatsAppLink | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();

  // Group invite: https://chat.whatsapp.com/<code >
  if (host === "chat.whatsapp.com") {
    const code = parsed.pathname.replace(/^\/+/, "").split("/")[0]?.trim();
    if (!code || !/^[A-Za-z0-9_-]{6,64}$/.test(code)) {
      return null;
    }

    const nativeUrl = `whatsapp://chat?code=${encodeURIComponent(code)}`;
    const androidIntentUrl = `intent://chat.whatsapp.com/${encodeURIComponent(
      code
    )}#Intent;scheme=https;package=com.whatsapp;S.browser_fallback_url=${encodeURIComponent(
      rawUrl
    )};end`;

    return {
      kind: "group",
      originalUrl: rawUrl,
      nativeUrl,
      androidIntentUrl,
    };
  }

  // Direct chat: https://wa.me/<phone>?text=... or https://api.whatsapp.com/send?phone=...
  if (host === "wa.me" || host === "api.whatsapp.com" || host === "www.whatsapp.com") {
    let phone = "";
    if (host === "wa.me") {
      phone = parsed.pathname.replace(/\D/g, "");
    } else {
      phone = (parsed.searchParams.get("phone") || "").replace(/\D/g, "");
    }

    const text = parsed.searchParams.get("text") || "";
    if (!phone && !text) {
      return null;
    }

    const params = new URLSearchParams();
    if (phone) params.set("phone", phone);
    if (text) params.set("text", text);
    const query = params.toString();

    const nativeUrl = `whatsapp://send?${query}`;
    const androidIntentUrl = `intent://send/?${query}#Intent;scheme=whatsapp;package=com.whatsapp;S.browser_fallback_url=${encodeURIComponent(
      rawUrl
    )};end`;

    return {
      kind: "chat",
      originalUrl: rawUrl,
      nativeUrl,
      androidIntentUrl,
    };
  }

  return null;
}
