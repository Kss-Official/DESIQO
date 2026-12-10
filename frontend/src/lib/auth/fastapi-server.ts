import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";

export interface FastApiAuthMeResponse {
  user: {
    id: string;
    email: string;
    name: string;
  };
  sessionId: string | null;
  role: "platform_admin" | "startup_owner" | "startup_member";
  isPlatformAdmin: boolean;
  startupId: string;
  memberRole: "startup_owner" | "startup_member";
}

export function getFastApiInternalUrl(): string {
  return (
    process.env.FASTAPI_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8000/api/v1"
  ).replace(/\/+$/, "");
}

export async function getServerBearerToken(
  request?: NextRequest
): Promise<string | null> {
  const authHeader = request?.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim() || null;
  }

  try {
    const tokenCaller = auth as unknown as {
      token?: () => Promise<{
        data?: { token?: string } | null;
        error?: unknown;
      }>;
    };
    if (typeof tokenCaller.token !== "function") {
      return null;
    }
    const tokenRes = await tokenCaller.token();
    return tokenRes?.data?.token ?? null;
  } catch {
    return null;
  }
}

/**
 * Fetches the authoritative RBAC + startup context from Python FastAPI for UX route guards.
 */
export async function fetchFastApiAuthMe(
  request?: NextRequest
): Promise<FastApiAuthMeResponse | null> {
  const token = await getServerBearerToken(request);
  if (!token) return null;

  try {
    const res = await fetch(`${getFastApiInternalUrl()}/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as FastApiAuthMeResponse;
  } catch {
    return null;
  }
}

/**
 * Transparent reverse-proxy forwarding legacy Next.js /api/* calls directly to FastAPI
 * so zero duplicate authorization or database business logic remains in Next.js.
 */
export async function proxyToFastApi(
  request: NextRequest,
  targetPath: string
): Promise<NextResponse> {
  const normalizedPath = targetPath.startsWith("/") ? targetPath : `/${targetPath}`;
  const query = request.nextUrl.search || "";
  const targetUrl = `${getFastApiInternalUrl()}${normalizedPath}${query}`;

  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  if (contentType) {
    headers.set("Content-Type", contentType);
  }

  const token = await getServerBearerToken(request);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const method = request.method.toUpperCase();
  const body =
    method === "GET" || method === "HEAD"
      ? undefined
      : await request.arrayBuffer();

  try {
    const upstream = await fetch(targetUrl, {
      method,
      headers,
      body,
      redirect: "manual",
      cache: "no-store",
    });

    if (upstream.status >= 300 && upstream.status < 400) {
      const location = upstream.headers.get("location");
      if (location) {
        return NextResponse.redirect(location, { status: upstream.status });
      }
    }

    const resBody = await upstream.arrayBuffer();
    const responseHeaders = new Headers();
    const upstreamType = upstream.headers.get("content-type");
    if (upstreamType) {
      responseHeaders.set("Content-Type", upstreamType);
    }
    responseHeaders.set("Cache-Control", "no-store");

    return new NextResponse(resBody, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `FastAPI backend unavailable: ${err.message}`
            : "FastAPI backend unavailable",
      },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
