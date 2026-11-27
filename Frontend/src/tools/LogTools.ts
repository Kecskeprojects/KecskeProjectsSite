import Constants from "../enum/Constants";
import NotificationTypeEnum from "../enum/NotificationTypeEnum";
import type INotificationMessage from "../interface/INotificationMessage";
import EnvironmentTools from "./EnvironmentTools";

export default class LogTools {
  static DebugLog(header: string, message: any) {
    if (!EnvironmentTools.IsProduction()) {
      console.log(Constants.DebugSeparator);
      console.log(header);
      console.log(message);
      console.log(Constants.DebugSeparator);
    }
  }

  // Replaced by the Notification component once it renders, this is only the fallback before that
  static setNotification(message: INotificationMessage) {
    if (!message || !message.message || !message.notificationType) {
      return;
    }
    alert(message.message);
  }

  static setErrorNotification(message: string): void {
    LogTools.setNotification({
      message: message,
      notificationType: NotificationTypeEnum.Error,
      notificationId: LogTools.nextNotificationId(),
    });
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

  // The id is the React key of the shown message, so each message needs its own. The time it replaced could be the same
  // for two messages raised in one millisecond: React then reused the first one's element for the second, whose fade-out
  // animation never started, so it stayed on the screen
  private static nextNotificationId(): number {
    LogTools.lastNotificationId += 1;
    return LogTools.lastNotificationId;
  }
}
