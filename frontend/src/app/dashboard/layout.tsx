import React, { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { fetchFastApiAuthMe } from "@/lib/auth/fastapi-server";

async function DashboardAccessGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const ctx = await fetchFastApiAuthMe();

  if (!ctx) {
    redirect("/login?redirect=/dashboard");
  }

  return <>{children}</>;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#FBF7F1] flex items-center justify-center text-xs font-semibold text-[#590907]">
          Loading workspace...
        </div>
      }
    >
      <DashboardAccessGuard>{children}</DashboardAccessGuard>
    </Suspense>
  );
}
