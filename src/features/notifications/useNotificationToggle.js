import { useState } from "react";
import ToastHandler from "../../shared/toast";
import {
  disableNotifications,
  enableNotifications,
  notificationPermission,
  notificationsAvailable,
  notificationsEnabled,
} from "./notifications";

export default function useNotificationToggle(user) {
  const [enabled, setEnabled] = useState(() => notificationsEnabled(user));
  const [busy, setBusy] = useState(false);
  const available = notificationsAvailable();

  async function toggle() {
    if (busy) return;
    setBusy(true);
    try {
      if (enabled) {
        await disableNotifications(user);
        setEnabled(false);
        ToastHandler.success("Sales reminders turned off.");
      } else {
        await enableNotifications(user);
        setEnabled(true);
        ToastHandler.success("Sales reminders turned on.");
      }
    } catch (error) {
      ToastHandler.error(error.message || "Could not update notifications.");
    } finally {
      setBusy(false);
    }
  }

  const blocked = notificationPermission() === "denied";
  return { enabled, busy, available, blocked, toggle };
}
