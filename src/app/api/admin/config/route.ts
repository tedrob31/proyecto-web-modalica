import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth";
import {
  LandingConfigSchema,
  ShortLinkSchema,
  SiteConfig,
} from "@/lib/config-schema";
import { getPublicSiteOrigin, getR2Env, isR2Configured } from "@/lib/env";
import { writeConfigToStorage } from "@/lib/r2";
import { getLiveSiteConfig, invalidateSiteConfigCache } from "@/lib/site-config";

const UpdateConfigPayloadSchema = z.object({
  landing: LandingConfigSchema.optional(),
  shortLinks: z.array(ShortLinkSchema).max(200).optional(),
});

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const { config, storageMode } = await getLiveSiteConfig();
    const { publicUrl, bucketName } = getR2Env();
    return NextResponse.json({
      config,
      storageMode,
      r2Configured: isR2Configured(),
      bucketName,
      publicUrlConfigured: Boolean(publicUrl),
      publicSiteOrigin: getPublicSiteOrigin(),
    });
  } catch (error) {
    console.error("GET /api/admin/config error:", error);
    return NextResponse.json(
      { error: "No se pudo leer la configuración actual." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = UpdateConfigPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Datos inválidos." },
      { status: 400 }
    );
  }

  try {
    const { config: current, storageMode } = await getLiveSiteConfig();
    const now = new Date().toISOString();

    const nextShortLinks = parsed.data.shortLinks ?? current.shortLinks;
    const seenSlugs = new Set<string>();
    for (const link of nextShortLinks) {
      if (seenSlugs.has(link.slug)) {
        return NextResponse.json(
          { error: `El slug "/${link.slug}" está duplicado.` },
          { status: 400 }
        );
      }
      seenSlugs.add(link.slug);
    }

    const updated: SiteConfig = {
      landing: parsed.data.landing ?? current.landing,
      shortLinks: nextShortLinks,
      updatedAt: now,
    };

    await writeConfigToStorage(updated);
    invalidateSiteConfigCache();

    return NextResponse.json({ config: updated, storageMode });
  } catch (error) {
    console.error("PUT /api/admin/config error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al guardar la configuración.",
      },
      { status: 500 }
    );
  }
}
