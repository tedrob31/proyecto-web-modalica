import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  SESSION_COOKIE_NAME,
  checkLoginRateLimit,
  clearLoginAttempts,
  createSessionToken,
  getSessionCookieOptions,
  isAdminAuthConfigured,
  isHttpsRequest,
  recordFailedLogin,
  verifyAdminCredentials,
} from "@/lib/auth";

const LoginSchema = z.object({
  username: z.string().min(1, "Ingresa tu usuario"),
  password: z.string().min(1, "Ingresa tu contraseña"),
});

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function POST(request: NextRequest) {
  if (!isAdminAuthConfigured()) {
    return NextResponse.json(
      {
        error:
          "ADMIN_USER y ADMIN_PASSWORD (o ADMIN_PASSWORD_HASH) no están configurados en .env.",
      },
      { status: 500 }
    );
  }

  const ip = getClientIp(request);
  const limit = checkLoginRateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Demasiados intentos fallidos. Espera ${Math.ceil(limit.retryAfterSec / 60)} min.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSec) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Credenciales inválidas." },
      { status: 400 }
    );
  }

  const valid = verifyAdminCredentials(parsed.data.username, parsed.data.password);
  if (!valid) {
    recordFailedLogin(ip);
    return NextResponse.json(
      { error: "Usuario o contraseña incorrectos." },
      { status: 401 }
    );
  }

  clearLoginAttempts(ip);
  const token = createSessionToken(parsed.data.username.trim());
  const response = NextResponse.json({ ok: true });
  response.cookies.set(
    SESSION_COOKIE_NAME,
    token,
    getSessionCookieOptions(isHttpsRequest(request))
  );
  return response;
}
