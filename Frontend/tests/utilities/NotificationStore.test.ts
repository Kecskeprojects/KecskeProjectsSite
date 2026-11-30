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
  it("keeps the messages in the order they came", () => {
    NotificationStore.add(message("First"));
    NotificationStore.add(message("Second"));

    expect(NotificationStore.getSnapshot().map((waiting) => waiting.message)).toEqual(["First", "Second"]);
  });

  it("leaves out a message without text", () => {
    NotificationStore.add(message(""));

    expect(NotificationStore.getSnapshot()).toEqual([]);
  });

  // A failing request can raise the same error twice
  it("leaves out a message that is already waiting", () => {
    NotificationStore.add(message("The server can't be reached."));
    NotificationStore.add(message("The server can't be reached."));

    expect(NotificationStore.getSnapshot()).toHaveLength(1);
  });

  it("drops the first message when it has been shown, and every one on clear", () => {
    NotificationStore.add(message("First"));
    NotificationStore.add(message("Second"));
    NotificationStore.add(message("Third"));

    NotificationStore.removeFirst();
    expect(NotificationStore.getSnapshot().map((waiting) => waiting.message)).toEqual(["Second", "Third"]);

    NotificationStore.clear();
    expect(NotificationStore.getSnapshot()).toEqual([]);
  });

  // useSyncExternalStore re-renders when the snapshot is a different array, and only then
  it("gives a new snapshot after a change, and the same one otherwise", () => {
    const before = NotificationStore.getSnapshot();
    expect(NotificationStore.getSnapshot()).toBe(before);

    NotificationStore.add(message("New"));

    expect(NotificationStore.getSnapshot()).not.toBe(before);
  });

  it("tells its subscribers about every change until they unsubscribe", () => {
    const listener = vi.fn();
    const unsubscribe = NotificationStore.subscribe(listener);

    NotificationStore.add(message("First"));
    NotificationStore.removeFirst();
    unsubscribe();
    NotificationStore.add(message("Second"));

    expect(listener).toHaveBeenCalledTimes(2);
  });
});
