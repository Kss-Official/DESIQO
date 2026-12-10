"use client";

import React, { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  createRealtimeClient,
  nodePostgresParsers,
  type RealtimeClient,
} from "@neon/realtime/client";
import { RealtimeProvider } from "@neon/realtime-react";

const RealtimeReadyContext = createContext(false);

export function useRealtimeReady() {
  return useContext(RealtimeReadyContext);
}

/**
 * Provides a shared browser-only Neon Realtime WebSocket client across client components.
 * Defers client instantiation to useEffect for Next.js cacheComponents compatibility.
 */
export function NeonProviders({ children }: { children: ReactNode }) {
  const [client, setClient] = useState<RealtimeClient | null>(null);

  useEffect(() => {
    const realtimeUrl = process.env.NEXT_PUBLIC_NEON_REALTIME_URL;
    if (!realtimeUrl) return;
    const rtClient = createRealtimeClient({
      url: realtimeUrl,
      parsers: nodePostgresParsers,
    });
    setClient(rtClient);
    return () => {
      rtClient.close();
    };
  }, []);

  if (!client) {
    return (
      <RealtimeReadyContext.Provider value={false}>
        {children}
      </RealtimeReadyContext.Provider>
    );
  }

  return (
    <RealtimeReadyContext.Provider value={true}>
      <RealtimeProvider client={client}>{children}</RealtimeProvider>
    </RealtimeReadyContext.Provider>
  );
}
