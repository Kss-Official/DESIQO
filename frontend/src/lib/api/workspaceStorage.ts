const ACTIVE_WORKSPACE_STORAGE_KEY = "desiqo_active_workspace_v1";

export function getActiveWorkspaceId(
  expectedUserId?: string | null
): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_WORKSPACE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      startupId?: string;
      userId?: string | null;
    };
    if (!parsed?.startupId) return null;
    if (expectedUserId && parsed.userId && parsed.userId !== expectedUserId) {
      window.localStorage.removeItem(ACTIVE_WORKSPACE_STORAGE_KEY);
      return null;
    }
    return parsed.startupId;
  } catch {
    return null;
  }
}

export function setActiveWorkspaceId(
  startupId: string,
  userId?: string | null
): void {
  if (typeof window === "undefined" || !startupId) return;
  try {
    window.localStorage.setItem(
      ACTIVE_WORKSPACE_STORAGE_KEY,
      JSON.stringify({ startupId, userId: userId || null })
    );
  } catch {
    // Ignore storage write errors
  }
}

export function clearActiveWorkspaceId(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ACTIVE_WORKSPACE_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup errors
  }
}
