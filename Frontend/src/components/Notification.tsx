import { useEffect, useRef, useSyncExternalStore, type JSX } from "react";
import { Outlet } from "react-router-dom";
import StyleTools from "../tools/StyleTools";
import NotificationStore from "../utilities/NotificationStore";

// Shows the waiting notifications as toasts above the page, the newest last, each until its animation ends
export default function Notification(): JSX.Element {
  const notifications = useSyncExternalStore(NotificationStore.subscribe, NotificationStore.getSnapshot);
  const toasts = useRef<HTMLDivElement>(null);
  const newestId = notifications.at(-1)?.notificationId;

  // Open all the time: without toasts in it there is nothing to see
  useEffect(() => {
    const popover = toasts.current;
    popover?.showPopover();
    return () => popover?.hidePopover();
  }, []);

  // A dialog or the sidebar's drawer, opened since, lies above the popover. Opened again, the popover is on top, and its
  // toasts start over
  useEffect(() => {
    if (newestId !== undefined && document.querySelector("dialog[open], [popover=auto]:popover-open")) {
      toasts.current?.hidePopover();
      toasts.current?.showPopover();
    }
  }, [newestId]);

  return (
    <>
      <div ref={toasts} className="toasts" popover="manual" aria-live="polite">
        {notifications.map((notification) => (
          <div
            key={notification.notificationId}
            className={StyleTools.joinClasses("toast", notification.notificationType)}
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
