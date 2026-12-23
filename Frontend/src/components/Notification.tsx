import { useEffect, useRef, useSyncExternalStore, type JSX } from "react";
import { Outlet } from "react-router-dom";
import StyleTools from "../tools/StyleTools";
import NotificationStore from "../utilities/NotificationStore";

// Shows the waiting notifications as toasts above the page, the newest last, each until its animation ends
export default function Notification(): JSX.Element {
  const notifications = useSyncExternalStore(NotificationStore.subscribe, NotificationStore.getSnapshot);
  const toasts = useRef<HTMLDivElement>(null);
  const newestId = notifications.at(-1)?.notificationId;

  // Open all the time. A dialog or the drawer opened since lies above it, until it is opened again
  useEffect(() => {
    if (document.querySelector("dialog[open], [popover=auto]:popover-open")) {
      toasts.current?.hidePopover();
    }

    toasts.current?.showPopover();
  }, [newestId]);

  return (
    <>
      <div ref={toasts} className="notifications" popover="manual" aria-live="polite">
        {notifications.map((notification) => (
          <div
            key={notification.notificationId}
            className={StyleTools.joinClasses("notification", notification.notificationType)}
            onAnimationEnd={() => NotificationStore.remove(notification.notificationId)}
          >
            {notification.message}
          </div>
        ))}
      </div>
      <Outlet />
    </>
  );
}
