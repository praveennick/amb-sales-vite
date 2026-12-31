import { FaBell, FaBellSlash } from "react-icons/fa";

export default function NotificationToggle({
  state,
  compact = false,
  icon: CompactIcon = FaBell,
}) {
  const { enabled, busy, available, blocked, toggle } = state;
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy || !available || blocked}
      aria-label={
        compact
          ? enabled
            ? "Turn off reminders"
            : "Turn on reminders"
          : undefined
      }
      className={
        compact
          ? "theme-toggle studio-top-reminders"
          : "premium-navlink w-full text-left disabled:cursor-not-allowed disabled:opacity-50"
      }
      title={
        !available
          ? "Add VITE_FIREBASE_VAPID_KEY to enable notifications"
          : blocked
            ? "Notifications are blocked in this browser's settings"
            : undefined
      }
    >
      {compact ? (
        <CompactIcon aria-hidden="true" />
      ) : enabled ? (
        <FaBellSlash aria-hidden="true" />
      ) : (
        <FaBell aria-hidden="true" />
      )}
      {!compact &&
        (busy
          ? "Updating reminders…"
          : enabled
            ? "Turn off reminders"
            : "Turn on reminders")}
    </button>
  );
}
