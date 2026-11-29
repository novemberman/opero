/**
 * Optional opaque analytics helpers for Guide V1.
 * Emits route / screen / topic / opaque ids / presentation kinds only —
 * never amounts, snippets, labels raw, or PII.
 */

import type { GuideScreenId, GuideTopicId } from "./guide-context";

export type GuideAnalyticsEvent = {
  name: "guide_open" | "guide_close" | "guide_topic_view" | "guide_mode_change";
  screen: GuideScreenId;
  topic?: GuideTopicId;
  mode?: string;
  documentId?: string;
  runId?: string;
  reportId?: string;
  healthScoreKind?: string;
  readinessStatus?: string;
};

/** Strip anything that could carry sensitive financial content. */
export function toSafeGuideAnalyticsPayload(event: GuideAnalyticsEvent): Record<string, string> {
  const payload: Record<string, string> = {
    name: event.name,
    screen: event.screen,
  };
  if (event.topic) payload.topic = event.topic;
  if (event.mode) payload.mode = event.mode;
  if (event.documentId) payload.documentId = event.documentId;
  if (event.runId) payload.runId = event.runId;
  if (event.reportId) payload.reportId = event.reportId;
  if (event.healthScoreKind) payload.healthScoreKind = event.healthScoreKind;
  if (event.readinessStatus) payload.readinessStatus = event.readinessStatus;
  return payload;
}
