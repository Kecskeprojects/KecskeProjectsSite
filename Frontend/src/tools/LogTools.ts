import Constants from "../enum/Constants";
import NotificationTypeEnum from "../enum/NotificationTypeEnum";
import type INotificationMessage from "../interface/INotificationMessage";
import NotificationStore from "../utilities/NotificationStore";
import EnvironmentTools from "./EnvironmentTools";

export default class LogTools {
  static DebugLog(header: string, message: unknown) {
    if (!EnvironmentTools.IsProduction()) {
      console.log(Constants.DebugSeparator);
      console.log(header);
      console.log(message);
      console.log(Constants.DebugSeparator);
    }
  }

  // The Notification component shows it, from the NotificationStore
  static setNotification(message: INotificationMessage) {
    NotificationStore.add(message);
  }

  static setErrorNotification(message: string): void {
    LogTools.setNotification({
      message: message,
      notificationType: NotificationTypeEnum.Error,
      notificationId: LogTools.nextNotificationId(),
    });
  }

  // Shown for a caught error that carries no text of its own
  static readonly UnexpectedError = "Unexpected error!";

  // For a .catch: an Error's message or a thrown text, and the general message for anything else
  static setCaughtErrorNotification(error: unknown): void {
    LogTools.DebugLog("[Error] Caught:", error);

    if (error instanceof Error && error.message) {
      LogTools.setErrorNotification(error.message);
    } else if (typeof error === "string" && error) {
      LogTools.setErrorNotification(error);
    } else {
      LogTools.setErrorNotification(LogTools.UnexpectedError);
    }
  }

  static setSuccessNotification(message: string): void {
    LogTools.setNotification({
      message: message,
      notificationType: NotificationTypeEnum.Success,
      notificationId: LogTools.nextNotificationId(),
    });
  }

  static setInfoNotification(message: string): void {
    LogTools.setNotification({
      message: message,
      notificationType: NotificationTypeEnum.Info,
      notificationId: LogTools.nextNotificationId(),
    });
  }

  private static lastNotificationId = 0;

  // The id is the shown message's React key, so a counter, not the time, which two messages could share
  private static nextNotificationId(): number {
    LogTools.lastNotificationId += 1;
    return LogTools.lastNotificationId;
  }
}
