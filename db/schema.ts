import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// One public-site aggregate per Seoul calendar period. Only available in the owner's Sites console.
export const trafficSummary = sqliteTable('traffic_summary', {
  period: text('period').primaryKey(),
  pageviews: integer('pageviews').notNull(),
  uniqueIps: integer('unique_ips').notNull(),
  unknownViews: integer('ip_unavailable_views').notNull(),
  firstDay: text('first_day_kst').notNull(),
  lastDay: text('last_day_kst').notNull(),
});

// A tag is specific to a single period. No raw address, per-tag view count or event history.
export const dedup = sqliteTable('traffic_dedup', {
  tag: text('tag').primaryKey(),
  expires: text('expires_kst'),
}, (t) => [index('traffic_expiry').on(t.expires)]);
