"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  ExternalLink,
  Film,
  Link2,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type { ShortLink, SiteConfig, VideoAsset } from "@/lib/config-schema";

type TabId = "landing" | "videos" | "links";

interface AdminDashboardProps {
  initialConfig: SiteConfig;
  initialVideos: VideoAsset[];
  storageMode: "r2" | "local";
  r2Configured: boolean;
  bucketName: string;
  publicUrlConfigured: boolean;
  publicSiteOrigin: string;
  adminUser: string;
}

function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx >= 2 ? 1 : 0)} ${units[idx]}`;
}

function normalizeSlugClient(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-");
}

export function AdminDashboard({
  initialConfig,
  initialVideos,
  storageMode,
  r2Configured,
  bucketName,
  publicUrlConfigured,
  publicSiteOrigin,
  adminUser,
}: AdminDashboardProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<TabId>("landing");
  const [config, setConfig] = useState<SiteConfig>(initialConfig);
  const [videos, setVideos] = useState<VideoAsset[]>(initialVideos);

  const [savingLanding, setSavingLanding] = useState(false);
  const [savingLinks, setSavingLinks] = useState(false);
  const [refreshingVideos, setRefreshingVideos] = useState(false);

  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [activateOnUpload, setActivateOnUpload] = useState(true);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  const [toast, setToast] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  // WhatsApp quick link builder helper
  const [waHelperOpen, setWaHelperOpen] = useState(false);
  const [waPhone, setWaPhone] = useState("");
  const [waText, setWaText] = useState("");

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((type: "ok" | "error", text: string) => {
    setToast({ type, text });
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function saveLanding(nextLanding = config.landing) {
    setSavingLanding(true);
    try {
      const res = await fetch("/api/admin/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ landing: nextLanding }),
      });
      const data = (await res.json()) as { config?: SiteConfig; error?: string };
      if (!res.ok || !data.config) {
        showToast("error", data.error || "No se pudo guardar la landing.");
        return false;
      }
      setConfig(data.config);
      showToast("ok", "Landing actualizada correctamente.");
      return true;
    } catch {
      showToast("error", "Error de red al guardar la landing.");
      return false;
    } finally {
      setSavingLanding(false);
    }
  }

  async function saveLinks(nextLinks = config.shortLinks) {
    setSavingLinks(true);
    try {
      const cleaned = nextLinks.map((item) => ({
        ...item,
        slug: normalizeSlugClient(item.slug),
        updatedAt: new Date().toISOString(),
      }));

      const res = await fetch("/api/admin/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shortLinks: cleaned }),
      });
      const data = (await res.json()) as { config?: SiteConfig; error?: string };
      if (!res.ok || !data.config) {
        showToast("error", data.error || "No se pudieron guardar los enlaces.");
        return;
      }
      setConfig(data.config);
      showToast("ok", "Enlaces cortos guardados.");
    } catch {
      showToast("error", "Error de red al guardar los enlaces.");
    } finally {
      setSavingLinks(false);
    }
  }

  async function refreshVideoList() {
    setRefreshingVideos(true);
    try {
      const res = await fetch("/api/admin/videos");
      const data = (await res.json()) as {
        videos?: VideoAsset[];
        activeVideoKey?: string | null;
        error?: string;
      };
      if (!res.ok) {
        showToast("error", data.error || "Error al listar videos.");
        return;
      }
      setVideos(data.videos ?? []);
    } catch {
      showToast("error", "No se pudo consultar R2.");
    } finally {
      setRefreshingVideos(false);
    }
  }

  async function handleFileSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadProgress(0);
    try {
      const presignRes = await fetch("/api/admin/videos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          contentType: file.type || "video/mp4",
          sizeBytes: file.size,
        }),
      });

      const presign = (await presignRes.json()) as {
        uploadUrl?: string;
        key?: string;
        error?: string;
      };

      if (!presignRes.ok || !presign.uploadUrl || !presign.key) {
        showToast("error", presign.error || "No se pudo preparar la subida.");
        setUploadProgress(null);
        return;
      }

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", presign.uploadUrl!);
        xhr.setRequestHeader("Content-Type", file.type || "video/mp4");

        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error(`R2 devolvió estado ${xhr.status}`));
          }
        };

        xhr.onerror = () => {
          reject(
            new Error(
              "Falló la subida directa a R2. Verifica la regla CORS del bucket."
            )
          );
        };

        xhr.send(file);
      });

      await refreshVideoList();

      if (activateOnUpload) {
        const nextLanding = {
          ...config.landing,
          activeVideoKey: presign.key,
        };
        await saveLanding(nextLanding);
      } else {
        showToast("ok", "Video subido a R2 (web/videos/).");
      }
    } catch (error) {
      showToast(
        "error",
        error instanceof Error ? error.message : "Error al subir el video."
      );
    } finally {
      setUploadProgress(null);
    }
  }

  async function handleSelectVideo(key: string) {
    const nextLanding = { ...config.landing, activeVideoKey: key };
    await saveLanding(nextLanding);
  }

  async function handleDeleteVideo(key: string) {
    setDeletingKey(key);
    try {
      const res = await fetch("/api/admin/videos", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        showToast("error", data.error || "No se pudo eliminar el video.");
        return;
      }
      setVideos((prev) => prev.filter((v) => v.key !== key));
      showToast("ok", "Video eliminado de R2.");
    } catch {
      showToast("error", "Error de red al eliminar el video.");
    } finally {
      setDeletingKey(null);
    }
  }

  function addShortLink() {
    const newItem: ShortLink = {
      id: crypto.randomUUID(),
      slug: "",
      label: "Nuevo enlace",
      targetUrl: "https://",
      active: true,
      updatedAt: new Date().toISOString(),
    };
    setConfig((prev) => ({
      ...prev,
      shortLinks: [...prev.shortLinks, newItem],
    }));
  }

  function updateShortLink(id: string, patch: Partial<ShortLink>) {
    setConfig((prev) => ({
      ...prev,
      shortLinks: prev.shortLinks.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  }

  function removeShortLink(id: string) {
    setConfig((prev) => ({
      ...prev,
      shortLinks: prev.shortLinks.filter((item) => item.id !== id),
    }));
  }

  async function copyShortUrl(id: string, slug: string) {
    const base =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1")
        ? window.location.origin
        : publicSiteOrigin;
    const url = `${base}/${slug}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  function applyWhatsappHelper() {
    const digits = waPhone.replace(/\D/g, "");
    if (!digits) {
      showToast("error", "Ingresa un número con código de país (ej. 51999999999).");
      return;
    }
    const base = `https://wa.me/${digits}`;
    const url = waText.trim()
      ? `${base}?text=${encodeURIComponent(waText.trim())}`
      : base;
    setConfig((prev) => ({
      ...prev,
      landing: { ...prev.landing, whatsappUrl: url },
    }));
    setWaHelperOpen(false);
  }

  const landingPreviewHref =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1")
      ? "/"
      : publicSiteOrigin;

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      <header className="sticky top-0 z-20 border-b border-neutral-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-950 text-sm font-bold text-white">
              M
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold text-neutral-950 sm:text-base">
                  Modalica Admin
                </h1>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    storageMode === "r2"
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      : "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                  }`}
                >
                  {storageMode === "r2"
                    ? `R2: ${bucketName}/web`
                    : "Modo local"}
                </span>
              </div>
              <p className="text-xs text-neutral-500">Sesión: {adminUser}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={landingPreviewHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50"
            >
              <span>Ver landing</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {(!r2Configured || !publicUrlConfigured) && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs leading-relaxed text-amber-900">
            <p className="font-semibold">Configuración de Cloudflare R2 pendiente</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {!r2Configured && (
                <li>
                  Agrega <code>R2_ACCOUNT_ID</code>, <code>R2_ACCESS_KEY_ID</code>{" "}
                  y <code>R2_SECRET_ACCESS_KEY</code> en <code>.env.local</code>{" "}
                  para guardar en <code>{bucketName}/web/config.json</code> y
                  subir videos.
                </li>
              )}
              {!publicUrlConfigured && (
                <li>
                  Define <code>R2_PUBLIC_URL</code> (ej.{" "}
                  <code>https://cdn.modalica.pe</code> o tu dominio{" "}
                  <code>.r2.dev</code>) para que la landing reproduzca los videos.
                </li>
              )}
            </ul>
          </div>
        )}

        <nav className="inline-flex rounded-xl border border-neutral-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setTab("landing")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              tab === "landing"
                ? "bg-neutral-950 text-white"
                : "text-neutral-600 hover:text-neutral-950"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>Landing</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("videos")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              tab === "videos"
                ? "bg-neutral-950 text-white"
                : "text-neutral-600 hover:text-neutral-950"
            }`}
          >
            <Film className="h-4 w-4" />
            <span>Videos ({videos.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("links")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              tab === "links"
                ? "bg-neutral-950 text-white"
                : "text-neutral-600 hover:text-neutral-950"
            }`}
          >
            <Link2 className="h-4 w-4" />
            <span>Acortador ({config.shortLinks.length})</span>
          </button>
        </nav>

        {tab === "landing" && (
          <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-neutral-950">
                  Contenido de la Landing (modalica.pe)
                </h2>
                <p className="text-xs text-neutral-500">
                  Tema blanco, título y subtítulo centrados, video vertical en bucle
                  y botón inferior de WhatsApp.
                </p>
              </div>
              <button
                type="button"
                disabled={savingLanding}
                onClick={() => saveLanding()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-neutral-950 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-60 sm:text-sm"
              >
                <Save className="h-4 w-4" />
                <span>{savingLanding ? "Guardando..." : "Guardar cambios"}</span>
              </button>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
                    Título principal
                  </label>
                  <input
                    type="text"
                    value={config.landing.title}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        landing: { ...prev.landing, title: e.target.value },
                      }))
                    }
                    className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm outline-none focus:border-neutral-900"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
                    Subtítulo (opcional)
                  </label>
                  <textarea
                    rows={3}
                    value={config.landing.subtitle}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        landing: { ...prev.landing, subtitle: e.target.value },
                      }))
                    }
                    placeholder="Breve texto debajo del título..."
                    className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
                    Texto del botón WhatsApp
                  </label>
                  <input
                    type="text"
                    value={config.landing.whatsappLabel}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        landing: {
                          ...prev.landing,
                          whatsappLabel: e.target.value,
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm outline-none focus:border-neutral-900"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-neutral-700">
                      URL de destino del botón
                    </label>
                    <button
                      type="button"
                      onClick={() => setWaHelperOpen((v) => !v)}
                      className="cursor-pointer text-xs font-medium text-emerald-700 hover:underline"
                    >
                      {waHelperOpen ? "Cerrar asistente" : "Armar enlace wa.me"}
                    </button>
                  </div>
                  <input
                    type="url"
                    value={config.landing.whatsappUrl}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        landing: { ...prev.landing, whatsappUrl: e.target.value },
                      }))
                    }
                    placeholder="https://wa.me/51999999999"
                    className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm outline-none focus:border-neutral-900"
                  />
                </div>

                {waHelperOpen && (
                  <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                    <p className="text-xs font-semibold text-emerald-900">
                      Generador rápido wa.me
                    </p>
                    <input
                      type="text"
                      value={waPhone}
                      onChange={(e) => setWaPhone(e.target.value)}
                      placeholder="Teléfono con código (ej. 51999999999)"
                      className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs outline-none"
                    />
                    <input
                      type="text"
                      value={waText}
                      onChange={(e) => setWaText(e.target.value)}
                      placeholder="Mensaje inicial opcional"
                      className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs outline-none"
                    />
                    <button
                      type="button"
                      onClick={applyWhatsappHelper}
                      className="cursor-pointer rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Aplicar URL
                    </button>
                  </div>
                )}

                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5">
                  <p className="text-xs font-semibold text-neutral-700">
                    Video activo en la landing
                  </p>
                  <p className="mt-1 truncate font-mono text-xs text-neutral-600">
                    {config.landing.activeVideoKey || "Ningún video seleccionado"}
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab("videos")}
                    className="mt-2 cursor-pointer text-xs font-semibold text-neutral-900 underline"
                  >
                    Ir a gestionar o subir videos
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {tab === "videos" && (
          <section className="space-y-5 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-neutral-950">
                  Videos verticales en R2 ({bucketName}/web/videos/)
                </h2>
                <p className="text-xs text-neutral-500">
                  Sube un MP4 vertical (9:16). Solo se lista y modifica la carpeta{" "}
                  <code>web/videos/</code>.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={refreshVideoList}
                  disabled={refreshingVideos || !r2Configured}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshingVideos ? "animate-spin" : ""}`}
                  />
                  <span>Actualizar</span>
                </button>
                <button
                  type="button"
                  disabled={!r2Configured || uploadProgress !== null}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-neutral-950 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                >
                  <Upload className="h-4 w-4" />
                  <span>Subir video</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  onChange={handleFileSelected}
                  className="hidden"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-neutral-600">
              <input
                type="checkbox"
                checked={activateOnUpload}
                onChange={(e) => setActivateOnUpload(e.target.checked)}
                className="h-4 w-4 rounded border-neutral-300 accent-neutral-950"
              />
              <span>Activar automáticamente en la landing al finalizar la subida</span>
            </label>

            {uploadProgress !== null && (
              <div className="space-y-1.5 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                <div className="flex justify-between text-xs font-medium text-neutral-700">
                  <span>Subiendo directo a Cloudflare R2...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200">
                  <div
                    className="h-full bg-neutral-950 transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {videos.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-200 py-12 text-center">
                <Film className="mx-auto h-8 w-8 text-neutral-300" />
                <p className="mt-2 text-sm font-medium text-neutral-600">
                  No hay videos en <code>web/videos/</code>
                </p>
                <p className="mt-1 text-xs text-neutral-400">
                  Sube tu primer video MP4 vertical de ~1 minuto.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
                {videos.map((video) => {
                  const isActive = config.landing.activeVideoKey === video.key;
                  return (
                    <div
                      key={video.key}
                      className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:px-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-neutral-900">
                            {video.fileName}
                          </p>
                          {isActive && (
                            <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                              Activo en landing
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-neutral-500">
                          {formatBytes(video.sizeBytes)} •{" "}
                          {video.uploadedAt
                            ? new Date(video.uploadedAt).toLocaleString("es-PE")
                            : "Fecha desconocida"}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {video.publicUrl && (
                          <a
                            href={video.publicUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                          >
                            <span>Ver</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}

                        {!isActive && (
                          <button
                            type="button"
                            disabled={savingLanding}
                            onClick={() => handleSelectVideo(video.key)}
                            className="cursor-pointer rounded-lg bg-neutral-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
                          >
                            Usar en landing
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isActive || deletingKey === video.key}
                          onClick={() => handleDeleteVideo(video.key)}
                          title={
                            isActive
                              ? "No puedes borrar el video activo"
                              : "Eliminar de R2"
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {tab === "links" && (
          <section className="space-y-5 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-neutral-950">
                  Acortador de enlaces (modalica.pe/[slug])
                </h2>
                <p className="text-xs text-neutral-500">
                  Redirección temporal <code>307</code> para poder cambiar el
                  destino cuando quieras sin caché pegada en navegadores.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={addShortLink}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
                >
                  <Plus className="h-4 w-4" />
                  <span>Nuevo enlace</span>
                </button>
                <button
                  type="button"
                  disabled={savingLinks}
                  onClick={() => saveLinks()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-neutral-950 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-60 sm:text-sm"
                >
                  <Save className="h-4 w-4" />
                  <span>{savingLinks ? "Guardando..." : "Guardar enlaces"}</span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {config.shortLinks.map((link) => (
                <div
                  key={link.id}
                  className="grid gap-3 rounded-xl border border-neutral-200 bg-neutral-50/50 p-4 sm:grid-cols-12 sm:items-end"
                >
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-neutral-600">
                      Etiqueta
                    </label>
                    <input
                      type="text"
                      value={link.label}
                      onChange={(e) =>
                        updateShortLink(link.id, { label: e.target.value })
                      }
                      placeholder="Grupo WhatsApp"
                      className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs outline-none focus:border-neutral-900"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-neutral-600">
                      Ruta corta (slug)
                    </label>
                    <div className="flex items-center rounded-lg border border-neutral-200 bg-white px-2.5">
                      <span className="text-xs text-neutral-400">/</span>
                      <input
                        type="text"
                        value={link.slug}
                        onChange={(e) =>
                          updateShortLink(link.id, {
                            slug: e.target.value.toLowerCase(),
                          })
                        }
                        placeholder="grupo"
                        className="w-full py-2 pl-1 text-xs font-medium outline-none"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-4">
                    <label className="mb-1 block text-[11px] font-semibold text-neutral-600">
                      URL destino
                    </label>
                    <input
                      type="url"
                      value={link.targetUrl}
                      onChange={(e) =>
                        updateShortLink(link.id, { targetUrl: e.target.value })
                      }
                      placeholder="https://chat.whatsapp.com/..."
                      className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs outline-none focus:border-neutral-900"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 sm:col-span-2 sm:justify-end">
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-neutral-700">
                      <input
                        type="checkbox"
                        checked={link.active}
                        onChange={(e) =>
                          updateShortLink(link.id, { active: e.target.checked })
                        }
                        className="h-4 w-4 rounded accent-neutral-950"
                      />
                      <span>Activo</span>
                    </label>

                    <button
                      type="button"
                      disabled={!link.slug}
                      onClick={() =>
                        copyShortUrl(link.id, normalizeSlugClient(link.slug))
                      }
                      title="Copiar URL corta"
                      className="cursor-pointer rounded-lg border border-neutral-200 bg-white p-2 text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
                    >
                      {copiedId === link.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => removeShortLink(link.id)}
                      title="Quitar enlace"
                      className="cursor-pointer rounded-lg border border-red-200 bg-white p-2 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {toast && (
        <div
          className={`fixed right-5 bottom-5 z-50 rounded-xl px-4 py-3 text-xs font-semibold shadow-lg ${
            toast.type === "ok"
              ? "bg-neutral-950 text-white"
              : "bg-red-600 text-white"
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
