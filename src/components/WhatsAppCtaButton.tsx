"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, X } from "lucide-react";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import {
  isAndroidUserAgent,
  isInAppBrowser,
  parseWhatsAppLink,
} from "@/lib/whatsapp-links";

interface WhatsAppCtaButtonProps {
  href: string;
  label: string;
}

export function WhatsAppCtaButton({ href, label }: WhatsAppCtaButtonProps) {
  const [bridgeOpen, setBridgeOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const parsed = parseWhatsAppLink(href);

  function getDirectLaunchUrl(): string {
    if (!parsed || typeof navigator === "undefined") return href;
    return isAndroidUserAgent(navigator.userAgent)
      ? parsed.androidIntentUrl
      : parsed.nativeUrl;
  }

  function handleClick(event: React.MouseEvent<HTMLAnchorElement>) {
    if (typeof navigator === "undefined" || !parsed) return;
    if (!isInAppBrowser(navigator.userAgent)) return;

    // Inside TikTok/Instagram WebView: break out cleanly instead of letting WebView strip deep-link params
    event.preventDefault();
    setBridgeOpen(true);
    window.location.href = getDirectLaunchUrl();
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(href).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleClick}
        className="inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-[#25D366] px-6 py-4 text-base font-semibold text-white shadow-[0_14px_34px_-6px_rgba(37,211,102,0.7)] ring-2 ring-white/80 transition hover:-translate-y-0.5 hover:bg-[#20bd5a] active:translate-y-0 sm:py-3.5 sm:ring-0"
      >
        <WhatsAppIcon className="h-5 w-5" />
        <span>{label}</span>
      </a>

      {bridgeOpen && parsed && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-left shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#25D366]/15 text-[#1fb858]">
                  <WhatsAppIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-neutral-950">
                    Abrir en WhatsApp
                  </h2>
                  <p className="text-xs text-neutral-500">
                    {parsed.kind === "group" ? "Invitación al grupo" : "Chat directo"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBridgeOpen(false)}
                aria-label="Cerrar"
                className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-neutral-600">
              El navegador interno de la app a veces bloquea abrir WhatsApp con
              el enlace completo. Toca el botón de abajo o abre esta página en
              tu navegador externo (<strong>⋯ &gt; Abrir en el navegador</strong>).
            </p>

            <div className="mt-5 space-y-2.5">
              <a
                href={getDirectLaunchUrl()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-3 text-sm font-semibold text-white shadow-md hover:bg-[#20bd5a]"
              >
                <WhatsAppIcon className="h-4 w-4" />
                <span>Abrir WhatsApp ahora</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-neutral-200 bg-white px-5 py-2.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Enlace copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copiar enlace de WhatsApp</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
