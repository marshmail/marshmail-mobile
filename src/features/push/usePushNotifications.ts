import { useQuery } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { usePathname, useRouter } from "expo-router";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { queryClient } from "../../api/cache";
import { markDevicesSeen } from "../../api/devices";
import { metaQuery } from "../../api/queries/meta";
import { sessionQuery } from "../../api/queries/session";
import { useAuth } from "../../state/auth";
import { usePush } from "../../state/push";
import { openReply } from "../compose/actions";
import { claim, mailActionOf, markReadFromNotification } from "./actions";
import {
  MARK_READ_ACTION,
  pushBuild,
  pushUnavailable,
  REPLY_ACTION,
  type PushUnavailable,
} from "./config";
import { onDevicePushToken, registerAgain } from "./register";
import { mailPushHref, parseMailPush } from "./route";

/** Why push cannot be used with the signed-in instance and this build; null when it can. */
export function usePushUnavailable(): PushUnavailable | null {
  const serverUrl = useAuth((s) => s.serverUrl) ?? "";
  const meta = useQuery({ ...metaQuery(serverUrl), enabled: !!serverUrl });
  return pushUnavailable(meta.data, pushBuild());
}

/**
 * Opens what a tapped mail push points at; "Reply" also opens the reply composer for the
 * announced message over its thread (as the Gmail app does). "Mark as read" is performed here
 * only when pressed with the app in the foreground (`live`: from the listener; actions.ts says
 * why). Anything else opens the app as it is.
 */
async function openNotification(
  response: Notifications.NotificationResponse,
  navigate: (href: string) => void,
  live: boolean,
): Promise<void> {
  Notifications.clearLastNotificationResponse();
  const { actionIdentifier } = response;
  if (actionIdentifier === MARK_READ_ACTION) {
    const action = mailActionOf(response);
    if (live && action && AppState.currentState === "active") {
      await markReadFromNotification(action);
    }
    return;
  }
  const isReply = actionIdentifier === REPLY_ACTION;
  if (actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER && !isReply) return;
  const push = parseMailPush(response.notification.request.content.data);
  if (!push || useAuth.getState().status !== "signedIn") return;
  const reply = isReply ? mailActionOf(response) : null;
  if (reply) {
    if (!claim(reply)) return;
    // A button press leaves the notification in place.
    Notifications.dismissNotificationAsync(reply.notificationId).catch(() => undefined);
  }
  let href: string | null;
  try {
    const session = await queryClient.fetchQuery(sessionQuery);
    href = mailPushHref(push, session.accounts ?? []);
  } catch {
    // Offline or signed out meanwhile: the app opens where it is.
    return;
  }
  if (!href) return;
  navigate(href);
  if (reply) await openReply(queryClient, reply.messageId, "reply", navigate);
}

/**
 * Looking at the mail here removes the phone's notifications (and so the launcher badge, which
 * on Android is their count) and tells the server (POST /devices/seen), which has the user's
 * other devices remove theirs. Runs when the app is active at mount (cold start, also from a
 * tap) and at every change to "active". Not tied to push being usable: notifications may be
 * showing after push was switched off. Nothing here is worth an error.
 */
function useClearOnForeground(signedIn: boolean): void {
  useEffect(() => {
    if (!signedIn) return;
    const seen = () => {
      Notifications.dismissAllNotificationsAsync().catch(() => undefined);
      markDevicesSeen().catch(() => undefined);
    };
    if (AppState.currentState === "active") seen();
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") seen();
    });
    return () => subscription.remove();
  }, [signedIn]);
}

/**
 * Push while signed in (mounted by the (app) layout): with push switched on here and usable, the
 * device is registered again at start-up and after sign-in (POST /devices is idempotent and
 * restores a device the server removed) and again whenever the push token rotates. Taps on a
 * notification, also the one that started the app, open the thread or the Inbox.
 */
export function usePushNotifications(): void {
  const status = useAuth((s) => s.status);
  const serverUrl = useAuth((s) => s.serverUrl);
  // The stored choice is read from AsyncStorage asynchronously.
  const hydrated = useSyncExternalStore(
    usePush.persist.onFinishHydration,
    usePush.persist.hasHydrated,
  );
  const unavailable = usePushUnavailable();
  const usable = status === "signedIn" && hydrated && unavailable === null;
  useClearOnForeground(status === "signedIn");
  const router = useRouter();
  const pathname = usePathname();
  // A tap is opened once the start screen has redirected: "/" redirects to the Inbox of the
  // default account, which would cover a thread opened from a cold start. "Reply" opens two
  // screens (the thread, then compose), in that order.
  const atStart = useRef(pathname === "/");
  const pending = useRef<string[]>([]);
  useEffect(() => {
    atStart.current = pathname === "/";
    if (atStart.current || pending.current.length === 0) return;
    const hrefs = pending.current;
    pending.current = [];
    for (const href of hrefs) router.push(href);
  }, [pathname, router]);

  // Not keyed on the switch itself: switching on in the settings registers already.
  useEffect(() => {
    if (!usable) return;
    void registerAgain();
    const subscription = Notifications.addPushTokenListener(onDevicePushToken);
    return () => subscription.remove();
  }, [usable, serverUrl]);

  useEffect(() => {
    if (status === "loading") return;
    if (status === "signedOut") {
      // A tap from before sign-out must not open anything after the next sign-in, and the
      // notifications show mail (sender, subject, snippet): none stays after sign-out.
      Notifications.clearLastNotificationResponse();
      Notifications.dismissAllNotificationsAsync().catch(() => undefined);
      return;
    }
    const open = (href: string) => {
      if (atStart.current || pending.current.length > 0) pending.current.push(href);
      else router.push(href);
    };
    const last = Notifications.getLastNotificationResponse();
    if (last) void openNotification(last, open, false);
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => void openNotification(response, open, true),
    );
    return () => subscription.remove();
  }, [status, router]);
}
