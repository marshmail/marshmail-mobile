import { act, screen, waitFor } from "expo-router/testing-library";
import { router } from "expo-router";
import { http, HttpResponse } from "msw";
import { AppState } from "react-native";
import { logout } from "../../api/auth";
import { defaultPush, usePush } from "../../state/push";
import {
  account,
  draft,
  labels,
  message,
  sessionBody,
  thread,
  threadDetail,
  threadPage,
} from "../../test/fixtures";
import { device, notifications, press, servePushMeta, setPushBuild, tap } from "../../test/push";
import { renderApp, signIn } from "../../test/router";
import { resetClaimsForTests } from "./actions";
import { resetDeviceTokenForTests } from "./register";
import { API, server, setupMsw } from "../../test/server";
import { resetAuth, secureStore } from "../../test/utils";

setupMsw();

const second = { ...account, id: "acc_2", email: "praca@example.com", position: 1 };

let registered: { pushToken: string; accountIds?: string[] | null }[];
let deleted: string[];

/** Runs `body` with AppState.currentState as given (a jest mock; a string on a device). */
async function inAppState(state: string, body: () => Promise<void>) {
  const before = Object.getOwnPropertyDescriptor(AppState, "currentState");
  Object.defineProperty(AppState, "currentState", { value: state, configurable: true });
  try {
    await body();
  } finally {
    if (before) Object.defineProperty(AppState, "currentState", before);
  }
}

/** Time for token events and any registrations they would cause. */
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 200)));

beforeEach(() => {
  resetDeviceTokenForTests();
  resetAuth();
  signIn();
  usePush.setState({ ...defaultPush });
  setPushBuild({});
  servePushMeta(["expo"]);
  registered = [];
  deleted = [];
  server.use(
    http.get(`${API}/session`, () =>
      HttpResponse.json({ ...sessionBody, accounts: [account, second] }),
    ),
    http.delete(`${API}/session`, () => new HttpResponse(null, { status: 204 })),
    http.post(`${API}/devices`, async ({ request }) => {
      const body = (await request.json()) as (typeof registered)[number];
      registered.push(body);
      return HttpResponse.json(device({ pushToken: body.pushToken, accountIds: body.accountIds }));
    }),
    http.get(`${API}/devices/current`, () => HttpResponse.json(device())),
    http.delete(`${API}/devices/:id`, ({ params }) => {
      deleted.push(String(params.id));
      return new HttpResponse(null, { status: 204 });
    }),
    http.get(`${API}/labels`, () => HttpResponse.json({ labels })),
    http.get(`${API}/accounts/:id/sync-status`, () => HttpResponse.json({}, { status: 404 })),
    http.get(`${API}/threads`, () => HttpResponse.json(threadPage([thread({})]))),
    http.get(`${API}/threads/t_1`, () => HttpResponse.json(threadDetail([message({ id: "m_1" })]))),
    http.get(`${API}/messages/:id/html`, () =>
      HttpResponse.text("<p>x</p>", { headers: { "Content-Type": "text/html" } }),
    ),
  );
});

afterEach(() => setPushBuild(null));

describe("registration while signed in", () => {
  it("registers again at start-up when push is on here, without asking again", async () => {
    usePush.setState({ enabled: true, accountIds: ["acc_2"], deviceId: "dev_1" });
    await renderApp("/settings");

    await waitFor(() => expect(registered).toHaveLength(1));
    expect(registered[0]).toEqual({
      provider: "expo",
      pushToken: "ExponentPushToken[test-1]",
      accountIds: ["acc_2"],
    });
    expect(notifications().__calls.slice(0, 2)).toEqual(["channel:mail", "getPermissions"]);
    expect(notifications().requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it("registers once at start-up although every token fetch emits the token", async () => {
    usePush.setState({ enabled: true, accountIds: null, deviceId: "dev_1" });
    await renderApp("/settings");
    await waitFor(() => expect(registered).toHaveLength(1));

    await settle();

    expect(registered).toHaveLength(1);
    expect(notifications().getExpoPushTokenAsync).toHaveBeenCalledTimes(1);
  });

  it("registers nothing when push is off here", async () => {
    await renderApp("/settings");
    await screen.findByTestId("settings-general");

    expect(registered).toEqual([]);
    expect(notifications().getExpoPushTokenAsync).not.toHaveBeenCalled();
  });

  it("registers nothing on a server without push", async () => {
    servePushMeta([]);
    usePush.setState({ enabled: true, accountIds: null, deviceId: "dev_1" });
    await renderApp("/settings");
    await screen.findByTestId("settings-general");

    expect(registered).toEqual([]);
  });

  it("registers the new token when the push token rotates", async () => {
    usePush.setState({ enabled: true, accountIds: null, deviceId: "dev_1" });
    await renderApp("/settings");
    await waitFor(() => expect(registered).toHaveLength(1));

    await settle();

    notifications().__state.token = "ExponentPushToken[test-2]";
    notifications().__state.deviceToken = "fcm-2";
    await act(async () => notifications().__emitToken({ type: "android", data: "fcm-2" }));

    await waitFor(() => expect(registered).toHaveLength(2));
    expect(registered[1]?.pushToken).toBe("ExponentPushToken[test-2]");
    // The event of that registration (fcm-2 again) registers nothing more.
    await settle();
    expect(registered).toHaveLength(2);
  });

  it("switches push off when the permission was taken away in the system settings", async () => {
    notifications().__state.permission = "denied";
    usePush.setState({ enabled: true, accountIds: null, deviceId: "dev_1" });
    await renderApp("/settings");

    await waitFor(() => expect(usePush.getState().enabled).toBe(false));
    expect(deleted).toEqual(["dev_1"]);
    expect(registered).toEqual([]);
    expect(notifications().requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it("asks a server with notification content (0.11.0) for data-only pushes", async () => {
    servePushMeta(["expo"], "0.11.0");
    usePush.setState({ enabled: true, accountIds: null, deviceId: "dev_1" });
    await renderApp("/settings");

    await waitFor(() => expect(registered).toHaveLength(1));
    expect(registered[0]).toEqual({
      provider: "expo",
      pushToken: "ExponentPushToken[test-1]",
      accountIds: null,
      dataOnly: true,
    });
  });

  it("forgets the choice on sign-out, so the next sign-in registers nothing", async () => {
    usePush.setState({ enabled: true, accountIds: null, deviceId: "dev_1" });
    await renderApp("/settings");
    await waitFor(() => expect(registered).toHaveLength(1));

    await act(() => logout());
    expect(usePush.getState()).toEqual(defaultPush);
    // Notifications show mail now: none stays after sign-out.
    await waitFor(() => expect(notifications().__calls).toContain("dismissAll"));
    // The server deletes the device with the session; the app sends no DELETE /devices.
    expect(deleted).toEqual([]);

    await act(async () => signIn());
    await act(async () => router.replace("/settings"));
    await screen.findByTestId("settings-general");
    notifications().__emitToken({ type: "android", data: "fcm-2" });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(registered).toHaveLength(1);
  });
});

describe("tapping a notification", () => {
  const mail = (over: Record<string, unknown>) => ({
    v: 1,
    type: "mail",
    accountId: "acc_1",
    threadId: "t_1",
    count: 1,
    ...over,
  });

  it("opens the thread of a single new message", async () => {
    const app = await renderApp("/settings");
    await screen.findByTestId("settings-general");

    await act(async () => notifications().__emitResponse(tap(mail({}))));

    await waitFor(() => expect(app.getPathname()).toBe("/u/0/inbox/t_1"));
  });

  it("opens the thread of a notification the app presented itself", async () => {
    const app = await renderApp("/settings");
    await screen.findByTestId("settings-general");

    // As present.ts writes it for one message of a burst (count 1, its own thread).
    await act(async () =>
      notifications().__emitResponse(tap(mail({ accountId: "acc_2", threadId: "t_1", count: 1 }))),
    );

    await waitFor(() => expect(app.getPathname()).toBe("/u/1/inbox/t_1"));
  });

  it("opens the Inbox of the account for several messages", async () => {
    const app = await renderApp("/settings");
    await screen.findByTestId("settings-general");

    await act(async () =>
      notifications().__emitResponse(tap(mail({ accountId: "acc_2", count: 3 }))),
    );

    await waitFor(() => expect(app.getPathname()).toBe("/u/1/inbox"));
  });

  it("opens the thread of the notification that started the app", async () => {
    notifications().__state.lastResponse = tap(mail({}));
    const app = await renderApp("/");

    await waitFor(() => expect(app.getPathname()).toBe("/u/0/inbox/t_1"));
    expect(notifications().__state.lastResponse).toBeNull();
  });

  it("ignores an unknown type or version and an account the user no longer has", async () => {
    const app = await renderApp("/settings");
    await screen.findByTestId("settings-general");

    await act(async () => {
      notifications().__emitResponse(tap({ v: 1, type: "calendar", accountId: "acc_1" }));
      notifications().__emitResponse(tap(mail({ v: 2 })));
      notifications().__emitResponse(tap(mail({ accountId: "acc_9" })));
    });
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(app.getPathname()).toBe("/settings");
  });

  it("opens nothing after sign-out", async () => {
    notifications().__state.lastResponse = tap(mail({}));
    resetAuth();
    secureStore().clear();
    const app = await renderApp("/settings");

    await waitFor(() => expect(app.getPathname()).toBe("/login"));
    expect(notifications().__state.lastResponse).toBeNull();
  });
});

describe("the buttons of a notification", () => {
  /** The data present.ts gives a one-message notification. */
  const one = {
    v: 1,
    type: "mail",
    accountId: "acc_2",
    threadId: "t_1",
    count: 1,
    messageId: "m_1",
  };
  let drafts: unknown[];
  let modified: unknown[];

  beforeEach(() => {
    resetClaimsForTests();
    drafts = [];
    modified = [];
    server.use(
      http.post(`${API}/drafts`, async ({ request }) => {
        drafts.push(await request.json());
        return HttpResponse.json(
          draft({ id: "d_5", accountId: "acc_2", threadId: "t_1", inReplyToMessageId: "m_1" }),
          { status: 201 },
        );
      }),
      http.post(`${API}/messages/modify`, async ({ request }) => {
        modified.push(await request.json());
        return HttpResponse.json({ threads: [] });
      }),
    );
  });

  it("Reply opens the reply composer over the thread and removes the notification", async () => {
    const app = await renderApp("/settings");
    await screen.findByTestId("settings-general");

    await act(async () => notifications().__emitResponse(press(one, "reply")));

    await waitFor(() => expect(app.getPathname()).toBe("/compose"));
    expect(app.getSearchParams()).toMatchObject({ draftId: "d_5" });
    expect(drafts).toEqual([{ replyToMessageId: "m_1", mode: "reply" }]);
    expect(notifications().__calls).toContain("dismiss:mail-m_1");
    expect(modified).toEqual([]);
    // Back from compose: the thread of the message.
    await act(async () => router.back());
    await waitFor(() => expect(app.getPathname()).toBe("/u/1/inbox/t_1"));
  });

  it("Reply that started the app opens the composer after the start-up redirect", async () => {
    notifications().__state.lastResponse = press(one, "reply");
    const app = await renderApp("/");

    await waitFor(() => expect(app.getPathname()).toBe("/compose"));
    expect(app.getSearchParams()).toMatchObject({ draftId: "d_5" });
    expect(drafts).toHaveLength(1);
    expect(notifications().__state.lastResponse).toBeNull();
    await act(async () => router.back());
    await waitFor(() => expect(app.getPathname()).toBe("/u/1/inbox/t_1"));
  });

  it("Reply delivered twice (listener and last response) creates one draft", async () => {
    const response = press(one, "reply");
    notifications().__state.lastResponse = response;
    const app = await renderApp("/settings");
    await act(async () => notifications().__emitResponse(response));

    await waitFor(() => expect(app.getPathname()).toBe("/compose"));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(drafts).toHaveLength(1);
  });

  it("Reply waits for sign-in and opens nothing after sign-out", async () => {
    notifications().__state.lastResponse = press(one, "reply");
    resetAuth();
    secureStore().clear();
    const app = await renderApp("/");

    await waitFor(() => expect(app.getPathname()).toBe("/login"));
    expect(drafts).toEqual([]);
    expect(notifications().__state.lastResponse).toBeNull();
  });

  it("Mark as read pressed with the app in the foreground is performed here, without navigating", async () => {
    const app = await renderApp("/settings");
    await screen.findByTestId("settings-general");

    await inAppState("active", async () => {
      await act(async () => notifications().__emitResponse(press(one, "mark_read")));
      await waitFor(() => expect(notifications().__calls).toContain("dismiss:mail-m_1"));
    });

    expect(modified).toEqual([{ ids: ["m_1"], addLabelIds: [], removeLabelIds: ["UNREAD"] }]);
    expect(app.getPathname()).toBe("/settings");
    expect(drafts).toEqual([]);
  });

  it("Mark as read is left to the background task otherwise, and never replayed", async () => {
    notifications().__state.lastResponse = press(one, "mark_read", { date: 1 });
    const app = await renderApp("/settings");
    await screen.findByTestId("settings-general");

    await inAppState("background", async () => {
      await act(async () => notifications().__emitResponse(press(one, "mark_read")));
    });
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(modified).toEqual([]);
    expect(notifications().__calls).not.toContain("dismiss:mail-m_1");
    expect(app.getPathname()).toBe("/settings");
    expect(notifications().__state.lastResponse).toBeNull();
  });
});

describe("clearing on foreground", () => {
  const appState = AppState as unknown as { addEventListener: jest.Mock };
  let seen: number;
  const dismissals = () => notifications().__calls.filter((c) => c === "dismissAll").length;
  /** Moves the app to another AppState, as React Native reports it. */
  const moveTo = (state: string) =>
    act(async () => {
      for (const [, listener] of appState.addEventListener.mock.calls) listener(state);
    });

  beforeEach(() => {
    seen = 0;
    appState.addEventListener.mockClear();
    server.use(
      http.post(`${API}/devices/seen`, () => {
        seen++;
        return new HttpResponse(null, { status: 204 });
      }),
    );
  });

  it("removes the notifications and tells the server at start-up and on every return", async () => {
    await inAppState("active", async () => {
      await renderApp("/settings");
      await screen.findByTestId("settings-general");
      await waitFor(() => expect(seen).toBe(1));
      expect(dismissals()).toBe(1);

      await moveTo("background");
      expect(seen).toBe(1);
      await moveTo("active");
      await waitFor(() => expect(seen).toBe(2));
      expect(dismissals()).toBe(2);
    });
  });

  it("leaves the server alone when signed out", async () => {
    await inAppState("active", async () => {
      resetAuth();
      secureStore().clear();
      await renderApp("/login");
      await moveTo("active");
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(seen).toBe(0);
  });

  it("is not an error when the server fails", async () => {
    server.use(http.post(`${API}/devices/seen`, () => HttpResponse.json({}, { status: 500 })));
    await inAppState("active", async () => {
      await renderApp("/settings");
      await screen.findByTestId("settings-general");
      await waitFor(() => expect(dismissals()).toBe(1));
    });
  });
});
