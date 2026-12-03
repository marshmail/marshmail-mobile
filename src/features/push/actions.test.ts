import * as TaskManager from "expo-task-manager";
import { delay, http, HttpResponse } from "msw";
import { useAuth } from "../../state/auth";
import { notifications, press } from "../../test/push";
import { signIn } from "../../test/router";
import { API, server, setupMsw } from "../../test/server";
import { resetAuth, secureStore } from "../../test/utils";
import { mailActionOf, markReadFromNotification, resetClaimsForTests } from "./actions";
import { MAIL_PUSH_TASK } from "./background";

setupMsw();

const data = {
  v: 1,
  type: "mail",
  accountId: "acc_2",
  threadId: "t_1",
  count: 1,
  messageId: "m_1",
};

/** The background task, as expo-task-manager runs it for a button press. */
const run = (payload: unknown) =>
  (TaskManager as unknown as { __run: (name: string, data: unknown) => Promise<void> }).__run(
    MAIL_PUSH_TASK,
    payload,
  );

let modified: unknown[];
let answer: () => Response | Promise<Response>;

beforeEach(() => {
  resetClaimsForTests();
  resetAuth();
  signIn();
  modified = [];
  answer = () => HttpResponse.json({ threads: [] });
  server.use(
    http.post(`${API}/messages/modify`, async ({ request }) => {
      modified.push(await request.json());
      return answer();
    }),
  );
});

describe("Mark as read from the background task", () => {
  it("marks the announced message read on the server, then removes the notification", async () => {
    await run(press(data, "mark_read", { raw: true }));

    expect(modified).toEqual([{ ids: ["m_1"], addLabelIds: [], removeLabelIds: ["UNREAD"] }]);
    expect(notifications().__calls).toEqual(["dismiss:mail-m_1"]);
    // Nothing is presented and nothing opens.
    expect(notifications().__presented).toEqual([]);
  });

  it("performs one press once, however often it is delivered", async () => {
    const response = press(data, "mark_read", { raw: true });
    await Promise.all([run(response), run(response)]);
    await run(response);

    expect(modified).toHaveLength(1);
  });

  it("leaves the notification when the session ended, and does nothing more", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    answer = () => HttpResponse.json({}, { status: 401 });
    const response = press(data, "mark_read", { raw: true });

    await run(response);
    // The 401 signed the app out: a second press sends nothing.
    answer = () => HttpResponse.json({ threads: [] });
    await run(response);

    expect(modified).toHaveLength(1);
    expect(notifications().__calls).toEqual([]);
    expect(notifications().__presented).toEqual([]);
    warn.mockRestore();
  });

  it.each([
    ["the server fails", () => HttpResponse.json({}, { status: 500 })],
    ["the network fails", () => HttpResponse.error()],
  ])("leaves the notification when %s, and a second press tries again", async (_, fail) => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    answer = fail;
    const response = press(data, "mark_read", { raw: true });

    await run(response);
    expect(modified).toHaveLength(1);
    expect(notifications().__calls).toEqual([]);
    // Nothing presented again either: the notification never went away (no second sound).
    expect(notifications().__presented).toEqual([]);

    answer = () => HttpResponse.json({ threads: [] });
    await run(response);
    expect(modified).toHaveLength(2);
    expect(notifications().__calls).toEqual(["dismiss:mail-m_1"]);
    warn.mockRestore();
  });

  it("gives up after the timeout and leaves the notification", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    answer = async () => {
      await delay(1000);
      return HttpResponse.json({ threads: [] });
    };
    const action = mailActionOf(press(data, "mark_read", { raw: true }))!;

    await markReadFromNotification(action, 100);

    expect(notifications().__calls).toEqual([]);
    warn.mockRestore();
  });

  it("does nothing after sign-out, also in a process the press just started", async () => {
    resetAuth();
    secureStore().clear();
    await run(press(data, "mark_read", { raw: true }));
    resetClaimsForTests();
    useAuth.setState({ status: "loading", serverUrl: null, token: null });
    await run(press(data, "mark_read", { raw: true }));

    expect(modified).toEqual([]);
    expect(notifications().__calls).toEqual([]);
  });

  it("leaves Reply to the app and ignores the generic notification and other payloads", async () => {
    await run(press(data, "reply", { raw: true }));
    const { messageId: _, ...generic } = data;
    await run(press({ ...generic, count: 3 }, "mark_read", { raw: true }));
    await run({ actionIdentifier: "mark_read", notification: { request: {} } });
    await run({
      actionIdentifier: "mark_read",
      notification: { request: { identifier: "x", content: { dataString: "{" } } },
    });

    expect(modified).toEqual([]);
    expect(notifications().__calls).toEqual([]);
  });
});

describe("mailActionOf", () => {
  it("reads the listener's mapped data and the task's JSON string alike", () => {
    const fromListener = mailActionOf(press(data, "mark_read"));
    const fromTask = mailActionOf(press(data, "mark_read", { raw: true }));

    expect(fromListener).toEqual({
      actionIdentifier: "mark_read",
      key: "mail-m_1|mark_read|1764151200000",
      notificationId: "mail-m_1",
      accountId: "acc_2",
      threadId: "t_1",
      messageId: "m_1",
    });
    expect(fromTask).toEqual(fromListener);
  });

  it("rejects a message id that is not one", () => {
    expect(mailActionOf(press({ ...data, messageId: "../x" }, "mark_read"))).toBeNull();
  });
});
