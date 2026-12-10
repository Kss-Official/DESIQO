import { rawSql } from "@neon/realtime/server";

export interface LiveNotificationRow {
  id: string;
  startup_id: string;
  title: string;
  detail: string;
  category: string;
  icon_kind: string;
  unread: boolean;
  created_at: Date | string;
}

export interface LivePostRow {
  id: string;
  startup_id: string;
  title: string;
  platform: string;
  status: string;
  caption: string;
  scheduled_for: string | null;
  image_url: string | null;
  created_at: Date | string;
}

/**
 * Deterministic read-only live query for a startup's workspace notifications.
 */
export function notificationsLiveQuery(startupId: string) {
  return rawSql<LiveNotificationRow>(
    `SELECT id, startup_id, title, detail, category, icon_kind, unread, created_at
     FROM desiqo_notifications
     WHERE startup_id = $1
     ORDER BY created_at DESC
     LIMIT 50`,
    [startupId]
  );
}

/**
 * Deterministic read-only live query for a startup's workspace posts.
 */
export function postsLiveQuery(startupId: string) {
  return rawSql<LivePostRow>(
    `SELECT id, startup_id, title, platform, status, caption, scheduled_for, image_url, created_at
     FROM desiqo_posts
     WHERE startup_id = $1
     ORDER BY created_at DESC
     LIMIT 100`,
    [startupId]
  );
}
