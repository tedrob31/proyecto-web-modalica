import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth";
import { VIDEOS_PREFIX } from "@/lib/config-schema";
import { isR2Configured } from "@/lib/env";
import {
  createVideoUploadPresignedUrl,
  deleteVideoFromR2,
  listVideosInR2,
} from "@/lib/r2";
import { getLiveSiteConfig } from "@/lib/site-config";

const PresignSchema = z.object({
  fileName: z.string().trim().min(1).max(160),
  contentType: z.string().trim().min(1).max(80),
  sizeBytes: z.number().int().positive(),
});

const DeleteSchema = z.object({
  key: z
    .string()
    .trim()
    .refine((k) => k.startsWith(VIDEOS_PREFIX), "Clave de video inválida."),
});

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const [{ config }, videos] = await Promise.all([
      getLiveSiteConfig(),
      listVideosInR2(),
    ]);

    return NextResponse.json({
      r2Configured: isR2Configured(),
      activeVideoKey: config.landing.activeVideoKey,
      videos,
    });
  } catch (error) {
    console.error("GET /api/admin/videos error:", error);
    return NextResponse.json(
      { error: "No se pudieron listar los videos en R2." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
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

  const parsed = PresignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Datos del archivo inválidos." },
      { status: 400 }
    );
  }

  try {
    const result = await createVideoUploadPresignedUrl(parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo generar la URL de subida.",
      },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest) {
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

  const parsed = DeleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Clave inválida." },
      { status: 400 }
    );
  }

  try {
    const { config } = await getLiveSiteConfig();
    if (config.landing.activeVideoKey === parsed.data.key) {
      return NextResponse.json(
        {
          error:
            "No puedes eliminar el video que está activo actualmente en la landing. Selecciona otro primero.",
        },
        { status: 409 }
      );
    }

    await deleteVideoFromR2(parsed.data.key);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/videos error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Error al eliminar el video.",
      },
      { status: 500 }
    );
  }
}
