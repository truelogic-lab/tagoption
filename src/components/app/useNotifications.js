import { useCallback, useEffect, useRef, useState } from "react";
import { isLive, notificationsApi } from "../../lib/api";

const KEY_PREFIX = "tagoption.notifications.";
const POLL_MS = 15000;

function sessionEmail() {
  try {
    const raw = localStorage.getItem("tagoption.session");
    if (!raw) return "anon";
    return JSON.parse(raw)?.user?.email || "anon";
  } catch {
    return "anon";
  }
}

function readLocal(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocal(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list.slice(0, 100)));
  } catch {}
}

export function useNotifications() {
  const [key] = useState(() => `${KEY_PREFIX}${sessionEmail()}`);
  const [items, setItems] = useState(() => readLocal(key));
  const [markingIds, setMarkingIds] = useState([]);
  const [markingAll, setMarkingAll] = useState(false);
  const [clearing, setClearing] = useState(false);
  const pollRef = useRef(null);
  const busyRef = useRef(new Set());

  useEffect(() => {
    if (!isLive()) writeLocal(key, items);
  }, [key, items]);

  const refresh = useCallback(async () => {
    if (!isLive()) return;
    try {
      const list = await notificationsApi.list();
      setItems(Array.isArray(list) ? list : []);
    } catch (error) {
      console.error("Could not refresh notifications:", error);
    }
  }, []);

  useEffect(() => {
    if (!isLive()) return;

    refresh();
    pollRef.current = setInterval(refresh, POLL_MS);

    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };

    document.addEventListener("visibilitychange", onVisible);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const unreadCount = items.filter((item) => !item.read).length;

  const push = useCallback(async (notification) => {
    if (isLive()) {
      await refresh();
      return;
    }

    const id = `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setItems((list) => [
      { id, at: new Date().toISOString(), read: false, ...notification },
      ...list,
    ]);
  }, [refresh]);

  const markRead = useCallback(async (id) => {
    if (!id || busyRef.current.has(id)) return;

    const item = items.find((entry) => entry.id === id);
    if (!item || item.read) return;

    busyRef.current.add(id);
    setMarkingIds((list) => [...list, id]);

    try {
      if (isLive()) {
        const result = await notificationsApi.markRead(id);
        if (result?.ok === false) {
          throw new Error("Notification could not be marked as read.");
        }
      }

      setItems((list) =>
        list.map((entry) =>
          entry.id === id ? { ...entry, read: true } : entry
        )
      );
    } catch (error) {
      console.error("Could not mark notification as read:", error);
      await refresh();
    } finally {
      busyRef.current.delete(id);
      setMarkingIds((list) => list.filter((value) => value !== id));
    }
  }, [items, refresh]);

  const markAllRead = useCallback(async () => {
    if (markingAll || unreadCount === 0) return;

    setMarkingAll(true);

    try {
      if (isLive()) {
        const result = await notificationsApi.markAllRead();
        if (result?.ok === false) {
          throw new Error("Notifications could not be marked as read.");
        }
      }

      setItems((list) => list.map((entry) => ({ ...entry, read: true })));
    } catch (error) {
      console.error("Could not mark all notifications as read:", error);
      await refresh();
    } finally {
      setMarkingAll(false);
    }
  }, [markingAll, unreadCount, refresh]);

  const remove = useCallback((id) => {
    setItems((list) => list.filter((entry) => entry.id !== id));
  }, []);

  const clear = useCallback(async () => {
    if (clearing || items.length === 0) return;

    setClearing(true);

    try {
      if (isLive()) {
        const result = await notificationsApi.clear();
        if (result?.ok === false) {
          throw new Error("Notifications could not be cleared.");
        }
      }

      setItems([]);
    } catch (error) {
      console.error("Could not clear notifications:", error);
      await refresh();
      throw error;
    } finally {
      setClearing(false);
    }
  }, [clearing, items.length, refresh]);

  return {
    items,
    unreadCount,
    push,
    markAllRead,
    markRead,
    remove,
    clear,
    refresh,
    markingIds,
    markingAll,
    clearing,
  };
}
