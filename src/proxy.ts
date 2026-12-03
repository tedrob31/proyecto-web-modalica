import { NextRequest, NextResponse } from "next/server";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0"]);

function extractHost(request: NextRequest): string {
  const raw =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    "";
  return raw.split(",")[0].trim().split(":")[0].toLowerCase();
}

function isAdminHost(host: string): boolean {
  const configuredAdminHost = (process.env.ADMIN_HOST || "app.modalica.pe")
    .trim()
    .toLowerCase();
  return host === configuredAdminHost || host === "app.localhost";
}

export function proxy(request: NextRequest) {
  const host = extractHost(request);
  const { pathname, search } = request.nextUrl;

  if (pathname === "/icon" || pathname === "/apple-icon") {
    return NextResponse.next();
  }

  if (host === "www.modalica.pe") {
    const canonical = new URL(`https://modalica.pe${pathname}${search}`);
    return NextResponse.redirect(canonical, 308);
  }

  if (isAdminHost(host)) {
    const hasSessionCookie = Boolean(
      request.cookies.get("modalica_admin_session")?.value
    );

    if (pathname === "/" || pathname === "/admin" || pathname.startsWith("/admin/")) {
      if (!hasSessionCookie) {
        const loginUrl = request.nextUrl.clone();
        loginUrl.pathname = "/login";
        return NextResponse.redirect(loginUrl, 307);
      }
      if (pathname === "/") {
        const url = request.nextUrl.clone();
        url.pathname = "/admin";
        return NextResponse.rewrite(url);
      }
      return NextResponse.next();
    }

    if (pathname.startsWith("/login") || pathname.startsWith("/api/")) {
      return NextResponse.next();
    }

    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url, 307);
  }

  // Local development direct access (localhost:3000) allows both public and admin routes
  if (LOCAL_HOSTS.has(host)) {
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      const hasSessionCookie = Boolean(
        request.cookies.get("modalica_admin_session")?.value
      );
      if (!hasSessionCookie) {
        const loginUrl = request.nextUrl.clone();
        loginUrl.pathname = "/login";
        return NextResponse.redirect(loginUrl, 307);
      }
    }
    return NextResponse.next();
  }

  // Public domain (modalica.pe): block admin surface
  if (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname.startsWith("/api/admin") ||
    pathname.startsWith("/api/auth")
  ) {
    return new NextResponse("Not Found", { status: 404 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
