"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { SealedLiveQuery } from "@neon/realtime/client";
import { useLiveQuery } from "@neon/realtime-react";
import { useRealtimeReady } from "@/components/providers/NeonProviders";
import type { LiveNotificationRow } from "@/lib/neon/realtime-queries";

interface SubscriberProps {
  sealedQuery: SealedLiveQuery<LiveNotificationRow>;
  initialData: LiveNotificationRow[];
  refreshQuery: () => Promise<SealedLiveQuery<LiveNotificationRow>>;
  onSync: (rows: readonly LiveNotificationRow[]) => void;
}

function LiveNotificationSubscriber({
  sealedQuery,
  initialData,
  refreshQuery,
  onSync,
}: SubscriberProps) {
  const [stableQuery] = useState(sealedQuery);
  const { data } = useLiveQuery(stableQuery, { refreshQuery, initialData });
  const onSyncRef = useRef(onSync);

  useEffect(() => {
    onSyncRef.current = onSync;
  }, [onSync]);

  useEffect(() => {
    if (data && data.length > 0) {
      onSyncRef.current(data);
    }
  }, [data]);

  return null;
}

interface BridgeProps {
  startupId: string;
  onSync: (rows: readonly LiveNotificationRow[]) => void;
}

/**
 * Fetches a sealed live query for workspace notifications and keeps it live via Neon Realtime.
 */
export function NotificationsRealtimeBridge({ startupId, onSync }: BridgeProps) {
  const realtimeReady = useRealtimeReady();
  const [payload, setPayload] = useState<{
    sealedQuery: SealedLiveQuery<LiveNotificationRow>;
    initialData: LiveNotificationRow[];
  } | null>(null);

  const fetchSealed = useCallback(async () => {
    const res = await fetch("/api/realtime/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startupId }),
    });
    if (!res.ok) {
      throw new Error(`Failed to seal notifications query (${res.status})`);
    }
    return (await res.json()) as {
      sealedQuery: SealedLiveQuery<LiveNotificationRow>;
      initialData: LiveNotificationRow[];
    };
  }, [startupId]);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_NEON_REALTIME_URL) return;
    let active = true;
    fetchSealed()
      .then((res) => {
        if (!active) return;
        setPayload(res);
        if (res.initialData?.length > 0) {
          onSync(res.initialData);
        }
      })
      .catch(() => {
        // Preserve offline/demo fallback silently if Neon Realtime is unreachable
      });
    return () => {
      active = false;
    };
  }, [fetchSealed, onSync]);

  const refreshQuery = useCallback(async () => {
    const next = await fetchSealed();
    return next.sealedQuery;
  }, [fetchSealed]);

  if (!realtimeReady || !process.env.NEXT_PUBLIC_NEON_REALTIME_URL || !payload) {
    return null;
  }

  return (
    <LiveNotificationSubscriber
      key={payload.sealedQuery.queryFingerprint}
      sealedQuery={payload.sealedQuery}
      initialData={payload.initialData}
      refreshQuery={refreshQuery}
      onSync={onSync}
    />
  );
}
