import type { Metadata } from "next";
import { VerticalVideoPlayer } from "@/components/VerticalVideoPlayer";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { buildPublicMediaUrl } from "@/lib/env";
import { getCachedSiteConfig } from "@/lib/site-config";

export async function generateMetadata(): Promise<Metadata> {
  const { landing } = await getCachedSiteConfig();
  return {
    title: landing.title,
    description: landing.subtitle || landing.title,
  };
}

export default async function LandingPage() {
  const { landing } = await getCachedSiteConfig();
  const videoUrl = buildPublicMediaUrl(landing.activeVideoKey);

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-start bg-white px-4 pt-6 pb-24 sm:justify-center sm:px-6 sm:py-6">
      <div className="flex w-full max-w-md flex-col items-center gap-4 text-center sm:gap-5">
        <header className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950 sm:text-3xl">
            {landing.title}
          </h1>
          {landing.subtitle ? (
            <p className="mx-auto max-w-sm text-sm leading-snug text-neutral-500">
              {landing.subtitle}
            </p>
          ) : null}
        </header>

        <section className="flex w-full justify-center">
          <VerticalVideoPlayer src={videoUrl} title={landing.title} />
        </section>

        <footer className="fixed inset-x-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-[360px] sm:static sm:inset-auto sm:w-full">
          <a
            href={landing.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-[#25D366] px-6 py-4 text-base font-semibold text-white shadow-[0_14px_34px_-6px_rgba(37,211,102,0.7)] ring-2 ring-white/80 transition hover:-translate-y-0.5 hover:bg-[#20bd5a] active:translate-y-0 sm:py-3.5 sm:ring-0"
          >
            <WhatsAppIcon className="h-5 w-5" />
            <span>{landing.whatsappLabel}</span>
          </a>
        </footer>
      </div>
    </main>
  );
}
