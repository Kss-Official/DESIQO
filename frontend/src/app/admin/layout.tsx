import React, { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { fetchFastApiAuthMe } from "@/lib/auth/fastapi-server";

async function AdminAccessGuard({ children }: { children: React.ReactNode }) {
  await connection();
  const ctx = await fetchFastApiAuthMe();

  if (!ctx) {
    redirect("/login?redirect=/admin");
  }

  if (!ctx.isPlatformAdmin) {
    redirect("/dashboard?error=admin_forbidden");
  }

  return <>{children}</>;
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#FBF7F1] flex items-center justify-center text-xs font-semibold text-[#590907]">
          Verifying admin access...
        </div>
      }
    >
      <AdminAccessGuard>{children}</AdminAccessGuard>
    </Suspense>
  );
}
