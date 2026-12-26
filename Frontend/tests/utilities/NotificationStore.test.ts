import { afterEach, describe, expect, it, vi } from "vitest";
import NotificationTypeEnum from "../../src/enum/NotificationTypeEnum";
import type INotificationMessage from "../../src/interface/INotificationMessage";
import NotificationStore from "../../src/utilities/NotificationStore";

afterEach(() => {
  NotificationStore.clear();
});

let nextId = 1;

function message(text: string): INotificationMessage {
  return { message: text, notificationType: NotificationTypeEnum.Error, notificationId: nextId++ };
}

describe("NotificationStore", () => {
  it("leaves out a message without text", () => {
    NotificationStore.add(message(""));

    expect(NotificationStore.getSnapshot()).toEqual([]);
  });

  // A failing request can raise the same error twice
  it("replaces a message that is raised again, as the newest", () => {
    const repeated = message("The server can't be reached.");
    NotificationStore.add(message("The server can't be reached."));
    NotificationStore.add(message("Something else"));
    NotificationStore.add(repeated);

    expect(NotificationStore.getSnapshot().map((shown) => shown.message)).toEqual([
      "Something else",
      "The server can't be reached.",
    ]);
    expect(NotificationStore.getSnapshot()[1]).toBe(repeated);
  });

  it("tells its subscribers about every change until they unsubscribe", () => {
    const listener = vi.fn();
    const unsubscribe = NotificationStore.subscribe(listener);

    const first = message("First");
    NotificationStore.add(first);
    NotificationStore.remove(first.notificationId);
    unsubscribe();
    NotificationStore.add(message("Second"));

    expect(listener).toHaveBeenCalledTimes(2);
  });
});
