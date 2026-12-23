import type INotificationMessage from "../interface/INotificationMessage";

// Outside React, so a message raised before Notification renders waits for it
export default class NotificationStore {
  private static queue: ReadonlyArray<INotificationMessage> = [];
  private static readonly listeners = new Set<() => void>();

  // A repeated one replaces the one still shown, so the same text is never there twice
  static add(message: INotificationMessage): void {
    if (!message.message) {
      return;
    }

    const others = NotificationStore.queue.filter((shown) => shown.message !== message.message);
    NotificationStore.queue = [...others, message];
    NotificationStore.notifyListeners();
  }

  static remove(notificationId: number): void {
    NotificationStore.queue = NotificationStore.queue.filter((shown) => shown.notificationId !== notificationId);
    NotificationStore.notifyListeners();
  }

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
