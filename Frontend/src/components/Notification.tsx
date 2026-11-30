import { useSyncExternalStore, type JSX } from "react";
import { Outlet } from "react-router-dom";
import "../css/Notification.css";
import NotificationStore from "../utilities/NotificationStore";

// Shows the waiting notifications one at a time, above the page: each until its fade-out animation ends
export default function Notification(): JSX.Element {
  const notifications = useSyncExternalStore(NotificationStore.subscribe, NotificationStore.getSnapshot);
  const currentNotification = notifications.length > 0 ? notifications[0] : null;

  const classNames =
    "notification-base notification-animation" +
    (currentNotification?.notificationType
      ? ` ${currentNotification?.notificationType}`
      : "");

  return (
    <>
      {currentNotification !== null ? (
        <div
          key={currentNotification.notificationId}
          onAnimationEnd={NotificationStore.removeFirst}
          className={classNames}
        >
          {currentNotification.message}
        </div>
      ) : null}
      <Outlet />
    </>
  );
}
