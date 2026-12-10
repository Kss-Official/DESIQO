import { NextRequest, NextResponse, connection } from "next/server";
import { fetchFastApiAuthMe } from "@/lib/auth/fastapi-server";
import { queryPg } from "@/lib/neon/db";
import {
  notificationsLiveQuery,
  type LiveNotificationRow,
} from "@/lib/neon/realtime-queries";
import { realtime } from "@/lib/neon/realtime-server";

export async function POST(request: NextRequest) {
  await connection();
  const ctx = await fetchFastApiAuthMe(request);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const query = notificationsLiveQuery(ctx.startupId);
    const [initialResult, sealedQuery] = await Promise.all([
      queryPg<LiveNotificationRow>(
        query.sql,
        query.parameters.map((p) => p.value)
      ),
      realtime.seal({ query }),
    ]);

    return NextResponse.json(
      {
        sealedQuery,
        initialData: initialResult.rows,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to seal live query",
      },
      { status: 500 }
    );
  }
}
