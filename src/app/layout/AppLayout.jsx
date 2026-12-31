import { Suspense, useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { FaTimes, FaStore, FaReceipt, FaSignOutAlt } from "react-icons/fa";
import { useAuth } from "../../features/auth/auth";
import { shops } from "../../shared/shops";
import LoadingSpinner from "../../shared/ui/LoadingSpinner";
import ErrorBoundary from "../../shared/ui/ErrorBoundary";
import NotificationToggle from "../../features/notifications/NotificationToggle";
import useNotificationToggle from "../../features/notifications/useNotificationToggle";
import ThemeToggle from "../../shared/theme/ThemeToggle";
import {
  FiGrid,
  FiShoppingBag,
  FiFileText,
  FiPackage,
  FiMenu,
  FiChevronRight,
  FiUsers,
  FiBell,
} from "react-icons/fi";

function ProfileAvatar({ user }) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [user.photoURL]);

  const label = user.displayName || user.email || "User";

  return (
    <div
      className="profile-avatar flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-linear-to-br from-violet-100 to-fuchsia-100 text-sm font-bold text-violet-800 ring-4 ring-white"
      aria-label={`${label}'s profile`}
    >
      {user.photoURL && !imageFailed ? (
        <img
          src={user.photoURL}
          alt=""
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        label.slice(0, 2).toUpperCase()
      )}
    </div>
  );
}

export default function AppLayout() {
  const { user, isAdmin, logout } = useAuth();
  const notificationToggle = useNotificationToggle(user);
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const menu = useRef(null),
    trigger = useRef(null);
  const sections = [
    {
      title: "Workspace",
      links: [
        ...(isAdmin
          ? [{ path: "/dashboard", name: "Overview", Icon: FiGrid }]
          : []),
        { path: "/stores", name: "Your stores", Icon: FiShoppingBag },
      ],
    },
    { title: "Store sales", links: shops },
    ...(isAdmin
      ? [
          {
            title: "Operations",
            links: [
              {
                path: "/sales-records",
                name: "Sales records",
                Icon: FiFileText,
              },
              { path: "/expenses", name: "Expenses", Icon: FaReceipt },
              { path: "/inventory", name: "Inventory", Icon: FiPackage },
              { path: "/admin-access", name: "People & access", Icon: FiUsers },
            ],
          },
        ]
      : []),
  ];
  const title =
    sections
      .flatMap((section) => section.links)
      .find((link) => link.path === location.pathname)?.name || "AMB Sales";
  useEffect(() => {
    document.title = title + " · AMB Sales";
  }, [title]);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    const triggerElement = trigger.current;
    document.body.style.overflow = "hidden";
    const focusable = () => [
      ...menu.current.querySelectorAll("a[href], button:not([disabled])"),
    ];
    focusable()[0]?.focus();
    const keydown = (event) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key === "Tab") {
        const elements = focusable(),
          first = elements[0],
          last = elements.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    const media = window.matchMedia("(min-width: 1024px)");
    const resize = () => {
      if (media.matches) setOpen(false);
    };
    media.addEventListener("change", resize);
    document.addEventListener("keydown", keydown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", keydown);
      media.removeEventListener("change", resize);
      triggerElement?.focus();
    };
  }, [open]);
  return (
    <div className="amb-layout min-h-dvh">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:p-3"
      >
        Skip to content
      </a>
      {open && (
        <button
          aria-label="Close navigation"
          tabIndex={-1}
          className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        ref={menu}
        role={open ? "dialog" : undefined}
        aria-modal={open || undefined}
        aria-label="Main navigation"
        className={`premium-sidebar fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r p-5 transition-transform motion-reduce:transition-none lg:translate-x-0 ${open ? "translate-x-0" : "invisible -translate-x-full lg:visible"}`}
      >
        <div className="studio-brand">
          <span className="brand-mark">A.</span>
          <div>
            <p className="text-lg font-bold tracking-tight">AMB Sales</p>
            <p className="nav-muted text-xs">Operations workspace</p>
          </div>
          <button
            className="ml-auto p-2 lg:hidden"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            <FaTimes />
          </button>
        </div>
        <nav className="studio-sidebar-nav">
          {sections.map((section) => (
            <div key={section.title} className="studio-nav-group">
              <p>{section.title}</p>
              {section.links.map(({ path, name, Icon, initials }, index) => (
                <NavLink
                  key={path}
                  to={path}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `premium-navlink ${isActive ? "selected" : ""}`
                  }
                >
                  {Icon ? (
                    <Icon aria-hidden="true" />
                  ) : (
                    <span
                      className={`studio-store-mark store-${index}`}
                      aria-hidden="true"
                    >
                      {initials[0]}
                    </span>
                  )}
                  <span>{name}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-account studio-sidebar-account">
          <div className="studio-account-identity">
            <ProfileAvatar user={user} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {user.displayName || user.email}
              </p>
              <p className="nav-muted text-xs">
                {isAdmin ? "Workspace admin" : "Team member"}
              </p>
            </div>
          </div>
          <NotificationToggle state={notificationToggle} />
          <button onClick={logout} className="premium-navlink mt-3 w-full">
            <FaSignOutAlt />
            Sign out
          </button>
        </div>
      </aside>
      <div className="studio-main min-w-0" inert={open ? true : undefined}>
        <header className="premium-topbar sticky top-0 z-20 flex items-center gap-3 border-b px-4 backdrop-blur-xl sm:px-8">
          <button
            aria-label="Open navigation"
            aria-expanded={open}
            onClick={(event) => {
              trigger.current = event.currentTarget;
              setOpen(true);
            }}
            className="studio-mobile-brand lg:hidden"
          >
            A.
          </button>
          <div className="studio-crumb min-w-0 flex-1">
            <span>Workspace</span>
            <FiChevronRight aria-hidden="true" />
            <h1 className="truncate">{title}</h1>
          </div>
          <ThemeToggle />
          <NotificationToggle
            state={notificationToggle}
            compact
            icon={FiBell}
          />
          <ProfileAvatar user={user} />
        </header>
        <main
          id="main-content"
          className="premium-workspace mx-auto w-full max-w-[1600px] p-4 sm:p-6 xl:p-8"
        >
          <ErrorBoundary key={location.pathname}>
            <Suspense fallback={<LoadingSpinner fullScreen />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
        <nav className="mobile-tabs lg:hidden" aria-label="Quick navigation">
          {(isAdmin
            ? [
                ["/dashboard", "Home", FiGrid],
                ["/stores", "Sales", FiShoppingBag],
                ["/sales-records", "Records", FiFileText],
                ["/inventory", "Stock", FiPackage],
              ]
            : [
                ["/stores", "Sales", FiShoppingBag],
                ...shops.map((shop) => [shop.path, shop.initials, FaStore]),
              ]
          ).map(([path, label, Icon]) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) =>
                "mobile-tab" +
                (isActive ||
                (isAdmin &&
                  path === "/stores" &&
                  location.pathname.startsWith("/sales/"))
                  ? " selected"
                  : "")
              }
            >
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
          <button
            className="mobile-tab"
            type="button"
            aria-expanded={open}
            aria-label="More pages"
            onClick={(event) => {
              trigger.current = event.currentTarget;
              setOpen(true);
            }}
          >
            <FiMenu aria-hidden="true" />
            <span>More</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
