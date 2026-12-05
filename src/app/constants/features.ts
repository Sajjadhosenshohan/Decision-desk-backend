// Feature keys that routes can gate on. The rows in the `features` table are created from FEATURE_CATALOG by the seed.
// Core decisions are not a feature: a tenant can never lose access to its own decisions.
export const FEATURE = {
  VOTING: "voting",
  INSIGHTS: "insights",
  EXPORT: "export",
} as const;

export type FeatureKey = (typeof FEATURE)[keyof typeof FEATURE];

export const FEATURE_CATALOG: { key: FeatureKey; name: string; description: string }[] = [
  { key: FEATURE.VOTING, name: "Voting", description: "Members vote up or down on a decision" },
  { key: FEATURE.INSIGHTS, name: "Insights", description: "Decision counts by status and by month" },
  { key: FEATURE.EXPORT, name: "CSV export", description: "Download decisions as a CSV file" },
];
