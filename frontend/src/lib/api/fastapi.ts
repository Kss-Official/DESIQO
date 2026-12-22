"use client";

import { authClient } from "@/lib/auth/client";
import {
  clearActiveWorkspaceId,
  getActiveWorkspaceId,
  setActiveWorkspaceId,
} from "./workspaceStorage";

export {
  clearActiveWorkspaceId,
  getActiveWorkspaceId,
  setActiveWorkspaceId,
};

let cachedToken: string | null = null;
let cachedExpiresAtMs = 0;
let inFlightTokenPromise: Promise<string | null> | null = null;

export function getFastApiBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"
  ).replace(/\/+$/, "");
}

export function clearFastApiTokenCache(): void {
  cachedToken = null;
  cachedExpiresAtMs = 0;
}

function decodeJwtExpiryMs(token: string): number {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return 0;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = JSON.parse(atob(base64)) as { exp?: number };
    return typeof json.exp === "number" ? json.exp * 1000 : 0;
  } catch {
    return 0;
  }
}

export async function getClientBearerToken(): Promise<string | null> {
  if (cachedToken && Date.now() < cachedExpiresAtMs - 30_000) {
    return cachedToken;
  }

  if (inFlightTokenPromise) {
    return inFlightTokenPromise;
  }

  inFlightTokenPromise = (async () => {
    try {
      const res = (await authClient.token()) as {
        data?: { token?: string } | null;
        error?: unknown;
      };
      const token = res?.data?.token ?? null;
      if (!token) {
        clearFastApiTokenCache();
        return null;
      }
      cachedToken = token;
      cachedExpiresAtMs = decodeJwtExpiryMs(token) || Date.now() + 60_000;
      return token;
    } catch {
      clearFastApiTokenCache();
      return null;
    } finally {
      inFlightTokenPromise = null;
    }
  })();

  return inFlightTokenPromise;
}

/**
 * Browser HTTP helper for calling Python FastAPI endpoints with Neon Auth Bearer JWT.
 */
export async function fastapiFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${getFastApiBaseUrl()}${normalizedPath}`;
  const headers = new Headers(init.headers);

  if (!(init.body instanceof FormData) && init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const activeWorkspaceId = getActiveWorkspaceId();
  if (activeWorkspaceId && !headers.has("X-Desiqo-Workspace")) {
    headers.set("X-Desiqo-Workspace", activeWorkspaceId);
  }

  const token = await getClientBearerToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let res = await fetch(url, {
    ...init,
    headers,
    cache: init.cache ?? "no-store",
  });

  // If token just expired or wasn't ready yet on mount/reload, refresh once and retry
  if (res.status === 401) {
    const hadToken = Boolean(token);
    clearFastApiTokenCache();
    if (!hadToken) {
      await new Promise((r) => setTimeout(r, 150));
    }
    const freshToken = await getClientBearerToken();
    if (freshToken) {
      headers.set("Authorization", `Bearer ${freshToken}`);
      res = await fetch(url, {
        ...init,
        headers,
        cache: init.cache ?? "no-store",
      });
    }
  }

  return res;
}
