import React, { useState } from "react";
import {
  LuX, LuArrowDown, LuArrowUp, LuRefreshCw, LuBell,
  LuTrash2, LuCheckCheck,
} from "react-icons/lu";

function timeAgo(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hr ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  });
}

function iconFor(type) {
  switch (type) {
    case "deposit": return <LuArrowDown />;
    case "withdraw": return <LuArrowUp />;
    case "trade": return <LuRefreshCw />;
    default: return <LuBell />;
  }
}

export default function NotificationsPanel({
  open,
  onClose,
  items = [],
  unreadCount = 0,
  onMarkAllRead,
  onMarkRead,
  onClear,
  markingIds = [],
  markingAll = false,
  clearing = false,
}) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearError, setClearError] = useState("");

  if (!open) return null;

  const handleClear = async () => {
    setClearError("");
    try {
      await onClear?.();
      setConfirmClear(false);
    } catch {
      setClearError("Couldn't clear notifications. Please try again.");
    }
  };

  return (
    <div className="notif" onClick={onClose}>
      <section
        className="notif__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="notif-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="notif__head">
          <div>
            <h3 className="notif__title" id="notif-title">Notifications</h3>
            <span className="notif__sub">
              {unreadCount > 0
                ? `${unreadCount} unread`
                : "You're all caught up"}
            </span>
          </div>

          <div className="notif__actions">
            {unreadCount > 0 && (
              <button
                type="button"
                className="notif__action"
                onClick={onMarkAllRead}
                disabled={markingAll}
              >
                <LuCheckCheck />
                {markingAll ? "Updating..." : "Mark all read"}
              </button>
            )}

            <button
              type="button"
              className="notif__close"
              onClick={onClose}
              aria-label="Close notifications"
            >
              <LuX />
            </button>
          </div>
        </header>

        <div className="notif__body">
          {items.length === 0 ? (
            <div className="notif__empty">
              <div className="notif__empty-icon"><LuBell /></div>
              <h4>No notifications yet</h4>
              <p>We'll let you know when there's an update on your account.</p>
            </div>
          ) : (
            items.map((notification) => {
              const pending = markingIds.includes(notification.id);

              return (
                <button
                  type="button"
                  key={notification.id}
                  className={`notif__row ${notification.read ? "" : "is-unread"}`}
                  onClick={() => onMarkRead?.(notification.id)}
                  disabled={notification.read || pending || markingAll || clearing}
                  aria-label={`${notification.title}${notification.read ? ", read" : ", mark as read"}`}
                >
                  <span className={`notif__icon notif__icon--${notification.type}`}>
                    {iconFor(notification.type)}
                  </span>

                  <span className="notif__body-text">
                    <strong>{notification.title}</strong>
                    {notification.body && <em>{notification.body}</em>}
                    <span className="notif__time">{timeAgo(notification.at)}</span>
                  </span>

                  {!notification.read && (
                    <span className="notif__unread">
                      {pending ? "Saving..." : <span className="notif__dot" />}
                    </span>
                  )}

                  {notification.read && (
                    <span className="notif__read-label">Read</span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <footer className="notif__foot">
            {confirmClear ? (
              <div className="notif__confirm">
                <span>Clear all notifications?</span>
                <button
                  type="button"
                  className="notif__confirm-cancel"
                  onClick={() => {
                    setConfirmClear(false);
                    setClearError("");
                  }}
                  disabled={clearing}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="notif__confirm-delete"
                  onClick={handleClear}
                  disabled={clearing}
                >
                  {clearing ? "Clearing..." : "Clear all"}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="notif__clear"
                onClick={() => setConfirmClear(true)}
                disabled={clearing || markingAll}
              >
                <LuTrash2 />
                Clear notifications
              </button>
            )}
            {clearError && (
              <p className="notif__error" role="alert">{clearError}</p>
            )}
          </footer>
        )}
      </section>
    </div>
  );
}
