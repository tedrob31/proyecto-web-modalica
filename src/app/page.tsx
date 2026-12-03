import type { Metadata } from "next";
import { VerticalVideoPlayer } from "@/components/VerticalVideoPlayer";
import { WhatsAppCtaButton } from "@/components/WhatsAppCtaButton";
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
          <WhatsAppCtaButton
            href={landing.whatsappUrl}
            label={landing.whatsappLabel}
          />
        </footer>
      </div>
    </main>
  );
}
