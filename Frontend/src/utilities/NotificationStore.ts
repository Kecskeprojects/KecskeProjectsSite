import type INotificationMessage from "../interface/INotificationMessage";

// The notifications waiting to be shown, outside React, so one raised before Notification renders waits for it.
// The methods React calls take this: void, so they can be passed on unbound
export default class NotificationStore {
  private static queue: ReadonlyArray<INotificationMessage> = [];
  private static readonly listeners = new Set<() => void>();

  // Leaves out an empty message, or one already waiting (a failing request can raise it twice)
  static add(message: INotificationMessage): void {
    if (!message.message || NotificationStore.queue.some((waiting) => waiting.message === message.message)) {
      return;
    }

    NotificationStore.queue = [...NotificationStore.queue, message];
    NotificationStore.notifyListeners();
  }

  static removeFirst(this: void): void {
    NotificationStore.queue = NotificationStore.queue.slice(1);
    NotificationStore.notifyListeners();
  }

  // Drops every waiting message
  static clear(): void {
    NotificationStore.queue = [];
    NotificationStore.notifyListeners();
  }

  // For useSyncExternalStore: a new array after every change, the same one otherwise
  static getSnapshot(this: void): ReadonlyArray<INotificationMessage> {
    return NotificationStore.queue;
  }

  static subscribe(this: void, listener: () => void): () => void {
    NotificationStore.listeners.add(listener);
    return () => NotificationStore.listeners.delete(listener);
  }

  private static notifyListeners(): void {
    NotificationStore.listeners.forEach((listener) => listener());
  }
}
