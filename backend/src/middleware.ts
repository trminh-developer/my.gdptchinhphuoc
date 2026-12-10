import { NextRequest, NextResponse } from "next/server";

const ALLOWED_METHODS = "GET,DELETE,PATCH,POST,PUT,OPTIONS";
const ALLOWED_HEADERS =
  "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization";

function getAllowedOrigins(): string[] {
  const raw = process.env.CORS_ORIGIN || "http://localhost:5173";
  return raw
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

function isOriginAllowed(origin: string | null): boolean {
  if (!origin) return false;
  const normalized = origin.replace(/\/+$/, "");
  const allowed = getAllowedOrigins();
  if (allowed.includes("*") || allowed.includes(normalized)) {
    return true;
  }
  if (
    process.env.CORS_ALLOW_VERCEL_PREVIEW === "true" &&
    /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized)
  ) {
    return true;
  }
  return false;
}

function applyCorsHeaders(res: NextResponse, origin: string | null) {
  if (origin && isOriginAllowed(origin)) {
    res.headers.set("Access-Control-Allow-Origin", origin);
    res.headers.set("Access-Control-Allow-Credentials", "true");
    res.headers.set("Access-Control-Allow-Methods", ALLOWED_METHODS);
    res.headers.set("Access-Control-Allow-Headers", ALLOWED_HEADERS);
    res.headers.set("Vary", "Origin");
  }
  return res;
}

export function middleware(req: NextRequest) {
  const origin = req.headers.get("origin");

  if (req.method === "OPTIONS") {
    const preflight = new NextResponse(null, { status: 204 });
    return applyCorsHeaders(preflight, origin);
  }

  const res = NextResponse.next();
  return applyCorsHeaders(res, origin);
}

export const config = {
  matcher: "/api/:path*",
};
