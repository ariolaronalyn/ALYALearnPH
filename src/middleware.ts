import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { verifyKidSession } from "@/lib/kidSession";

// manual §5.2 — route guards
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });

  if (pathname.startsWith("/admin") && (token as { role?: string } | null)?.role !== "super_admin") {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  if (pathname.startsWith("/app") && !token) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  if (pathname.startsWith("/kid")) {
    const kidCookie = req.cookies.get("kid_session")?.value;
    const kidPayload = kidCookie ? await verifyKidSession(kidCookie) : null;
    if (!kidPayload) {
      return NextResponse.redirect(new URL("/select-profile", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/app/:path*", "/kid/:path*"],
};
