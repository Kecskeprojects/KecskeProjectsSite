import type INotificationMessage from "../interface/INotificationMessage";

// The notifications waiting to be shown, oldest first. LogTools adds them, and the Notification component reads them with
// useSyncExternalStore and shows the first until its fade-out animation ends. The queue lives outside React, so a message
// raised before the component is on the page (while App is still loading) waits for it instead of getting lost. The
// methods React calls back (subscribe, getSnapshot, removeFirst) take this: void, so they can be passed on unbound: they
// use the class's name, never this, and the compiler holds them to that
export default class NotificationStore {
  private static queue: ReadonlyArray<INotificationMessage> = [];
  private static readonly listeners = new Set<() => void>();

  // A message without text is left out, and so is one already waiting: a failing request can raise the same error twice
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
