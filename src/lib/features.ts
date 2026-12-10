import { useQuery } from "@tanstack/react-query";
import { metaQuery } from "../api/queries/meta";
import type { Meta } from "../api/types";
import { useAuth } from "../state/auth";

/** Features of a later API than the oldest server the app supports (0.3.0). */
export type ServerFeature =
  | "search"
  | "snooze"
  | "schedule"
  | "settings"
  | "filters"
  | "labels"
  | "thumbnails"
  | "inlineImages"
  | "language"
  | "notificationContent";

/**
 * The first server version of each feature. `GET /meta` has no feature flags (plan 5.1 lists
 * them, the contract does not; see docs/NOTES-FOR-MARSHMAIL.md), so the app decides by version.
 */
const SINCE: Record<ServerFeature, string> = {
  search: "0.4.0",
  snooze: "0.4.0",
  schedule: "0.4.0",
  settings: "0.4.0",
  filters: "0.4.0",
  // PATCH /labels/{id} with colours, parent and showInList; keywordState.
  labels: "0.4.0",
  thumbnails: "0.4.0",
  // POST /uploads with inline=true answers a cid.
  inlineImages: "0.4.0",
  // Settings.language (en | pl), the UI language shared by every client of the user.
  language: "0.6.0",
  // GET /messages?ids= and POST /devices with dataOnly: the app presents new-mail notifications
  // with sender, subject and snippet (src/features/push/present.ts).
  notificationContent: "0.11.0",
};

/** MAJOR.MINOR.PATCH of a version ("v0.4.0", "0.4.0-rc.1", "0.4"); null when it is none. */
function parse(version: string): [number, number, number] | null {
  const m = /^v?(\d+)\.(\d+)(?:\.(\d+))?/.exec(version.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)] : null;
}

/**
 * Compares two versions by MAJOR.MINOR.PATCH (a pre-release counts as its release): negative,
 * zero or positive. A version that does not parse ("dev", "", a commit) is the newest.
 */
export function compareVersions(a: string, b: string): number {
  const pa = parse(a);
  const pb = parse(b);
  if (!pa || !pb) return pa ? -1 : pb ? 1 : 0;
  const [a1, a2, a3] = pa;
  const [b1, b2, b3] = pb;
  return a1 !== b1 ? a1 - b1 : a2 !== b2 ? a2 - b2 : a3 - b3;
}

/** Whether the server of `meta` has a feature; false while /meta is not known. */
export function hasServerFeature(
  meta: Pick<Meta, "serverVersion"> | undefined,
  feature: ServerFeature,
): boolean {
  if (!meta) return false;
  return compareVersions(meta.serverVersion ?? "", SINCE[feature]) >= 0;
}

/**
 * GET /meta as an unknown server may answer it. `Meta.push` is required in the 0.10.0 contract,
 * but servers before 0.10.0 do not send it, so it is read as optional.
 */
export type MetaMaybePush = Omit<Meta, "push"> & { push?: Meta["push"] | null };

/**
 * Whether the server pushes new mail through Expo: unlike the features above it is a flag of
 * `GET /meta` (`push.providers` contains "expo"), because an instance can switch push off
 * (MARSHMAIL_PUSH_ENABLED=false answers `[]`). Servers before 0.10.0 have no `push` field at all, which
 * the generated type (`push` required) does not show; hence the optional chaining.
 */
export function hasServerPush(meta: MetaMaybePush | undefined): boolean {
  return !!meta?.push?.providers?.includes("expo");
}

/** hasServerFeature for the instance the user is signed in to (GET /meta, cached for good). */
export function useServerFeature(feature: ServerFeature): boolean {
  const serverUrl = useAuth((s) => s.serverUrl) ?? "";
  const meta = useQuery({ ...metaQuery(serverUrl), enabled: !!serverUrl });
  return hasServerFeature(meta.data, feature);
}
