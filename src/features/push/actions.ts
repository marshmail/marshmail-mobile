import * as Notifications from "expo-notifications";
import { queryClient } from "../../api/cache";
import { keys } from "../../api/keys";
import { sendMessageModify } from "../../api/mutations/messages";
import { MARK_READ_ACTION } from "./config";
import { signedIn, withTimeout } from "./present";
import { notifiedMessageId, parseMailPush } from "./route";

/**
 * The buttons of a one-message notification (present.ts). How expo-notifications 58 delivers a
 * press on Android (NotificationsService.onReceiveNotificationResponse → ExpoHandlingDelegate):
 *
 * - every press reaches the response listener of a running app, or, when no JS has subscribed
 *   yet, is kept as the last response (getLastNotificationResponse);
 * - a press on a button (not a tap on the notification) while the app is not in the foreground
 *   also runs the background task (background.ts), in a process started without a screen when
 *   the app was not running;
 * - "Reply" (opensAppToForeground) brings the app forward, "Mark as read" does not;
 * - a button press leaves the notification in place: the app dismisses it itself.
 *
 * So "Mark as read" is performed by the background task, and by the response listener only for a
 * press while the app is in the foreground; a replayed last response never performs it. "Reply"
 * is only handled by the app's screens (usePushNotifications). Within one JS run a response is
 * handled at most once (claim). The notification is dismissed only after the server marked the
 * message read: when the request fails (offline, server unreachable, session ended) it stays.
 */

/** How long "Mark as read" waits for the server before it gives up (the notification stays). */
export const MARK_READ_TIMEOUT_MS = 10_000;

/** A press on a button of a one-message notification. */
export type MailAction = {
  actionIdentifier: string;
  /** The same press, whichever way it was delivered. */
  key: string;
  /** The notification's identifier (`mail-<messageId>`), to dismiss it. */
  notificationId: string;
  accountId: string;
  threadId: string;
  messageId: string;
};

type RawResponse = {
  actionIdentifier?: unknown;
  notification?: {
    date?: unknown;
    request?: { identifier?: unknown; content?: { data?: unknown; dataString?: unknown } };
  };
};

/** The data of a notification: mapped by the listener, a JSON string in the background task. */
function contentData(content: { data?: unknown; dataString?: unknown } | undefined): unknown {
  if (content?.data) return content.data;
  if (typeof content?.dataString !== "string") return null;
  try {
    return JSON.parse(content.dataString);
  } catch {
    return null;
  }
}

/**
 * The press a notification response stands for (from the response listener, the last response
 * or the background task's payload); null for a notification without a message (the generic one)
 * or anything that is not ours.
 */
export function mailActionOf(response: unknown): MailAction | null {
  if (typeof response !== "object" || response === null) return null;
  const { actionIdentifier, notification } = response as RawResponse;
  const identifier = notification?.request?.identifier;
  if (typeof actionIdentifier !== "string" || typeof identifier !== "string") return null;
  const data = contentData(notification?.request?.content);
  const push = parseMailPush(data);
  const messageId = notifiedMessageId(data);
  if (!push?.threadId || !messageId) return null;
  return {
    actionIdentifier,
    key: `${identifier}|${actionIdentifier}|${String(notification?.date ?? "")}`,
    notificationId: identifier,
    accountId: push.accountId,
    threadId: push.threadId,
    messageId,
  };
}

const claimed = new Set<string>();

/** True the first time a press is seen in this JS run; false for the same press again. */
export function claim(action: MailAction): boolean {
  if (claimed.has(action.key)) return false;
  claimed.add(action.key);
  return true;
}

/** Test helper: a new JS run. */
export function resetClaimsForTests(): void {
  claimed.clear();
}

/**
 * "Mark as read": POST /messages/modify -UNREAD for the announced message (the message, not its
 * thread, as the message actions of an open thread do: other new messages of the thread keep
 * their own notifications), then the notification goes. Nothing after sign-out. A failed
 * request leaves the notification and can be retried with the same button.
 */
export async function markReadFromNotification(
  action: MailAction,
  timeoutMs = MARK_READ_TIMEOUT_MS,
): Promise<void> {
  if (!claim(action)) return;
  try {
    if (!(await signedIn())) return;
    await withTimeout(
      (signal) =>
        sendMessageModify(
          queryClient,
          {
            accountId: action.accountId,
            threadId: action.threadId,
            ids: [action.messageId],
            remove: ["UNREAD"],
          },
          signal,
        ),
      timeoutMs,
    );
  } catch (err) {
    claimed.delete(action.key);
    console.warn("Mark as read from a notification failed", err);
    return;
  }
  void queryClient.invalidateQueries({ queryKey: keys.labels(action.accountId) });
  await Notifications.dismissNotificationAsync(action.notificationId).catch(() => undefined);
}

/**
 * A notification response in the background task (payload with `actionIdentifier`): performs
 * "Mark as read". "Reply" opens the app, whose screens handle it; a tap never runs the task.
 */
export async function handleNotificationAction(payload: unknown): Promise<void> {
  const action = mailActionOf(payload);
  if (action?.actionIdentifier === MARK_READ_ACTION) await markReadFromNotification(action);
}
