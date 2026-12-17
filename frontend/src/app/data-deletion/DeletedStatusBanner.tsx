"use client";

import React from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";

/**
 * Displays a confirmation banner when redirected here after account deletion.
 */
export default function DeletedStatusBanner() {
  const searchParams = useSearchParams();
  if (searchParams.get("deleted") !== "1") {
    return null;
  }

  return (
    <div
      role="status"
      className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] px-5 py-4 flex items-start gap-3 text-xs sm:text-sm text-[#065F46] shadow-xs"
    >
      <CheckCircle2 size={18} className="shrink-0 mt-0.5 text-[#047857]" />
      <div>
        <p className="font-bold">
          Your DESIQO account data deletion request has been processed.
        </p>
        <p className="text-xs mt-0.5 text-[#065F46]/90">
          Your workspace records, media assets, and stored social OAuth tokens
          have been removed, and your session has been signed out.
        </p>
      </div>
    </div>
  );
}
