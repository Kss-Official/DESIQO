import { NextRequest, connection } from "next/server";
import { proxyToFastApi } from "@/lib/auth/fastapi-server";

export async function GET(request: NextRequest) {
  await connection();
  return proxyToFastApi(request, "/storage/file");
}

export async function DELETE(request: NextRequest) {
  await connection();
  return proxyToFastApi(request, "/storage/file");
}
