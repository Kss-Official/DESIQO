import { createRealtime } from "@neon/realtime/server";
import { getPostgresDbName } from "./db";

const secret = process.env.NEON_REALTIME_SECRET;

if (!secret) {
  throw new Error("NEON_REALTIME_SECRET environment variable is required.");
}

export const realtime = createRealtime({
  secret,
  db: getPostgresDbName(),
});
