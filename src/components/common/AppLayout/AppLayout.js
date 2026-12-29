import React, { useEffect, useState } from "react";
import { Outlet, NavLink, useLocation } from "react-router-dom";
import { FiGrid, FiShoppingBag, FiFileText, FiBox, FiMenu, FiX, FiLogOut, FiCreditCard } from "react-icons/fi";
import { adminEmails } from "../../../adminEmails";
import { ThemeButton } from "../Theme";

const shops = [
  { name: "The Juice Hut", path: "/submit/juice-hut", initials: "JH", tone: "juice" },
  { name: "Bubble Tea N Cotton Candy", path: "/submit/bubble-tea", initials: "BT", tone: "bubble" },
  { name: "Coffee N Candy", path: "/submit/coffee-candy", initials: "CC", tone: "coffee" },
];
const baseLinks = [
  { name: "Overview", path: "/dashboard", icon: FiGrid, admin: true, short: "Home" },
  { name: "Your stores", path: "/shopSelection", icon: FiShoppingBag, short: "Sales" },
];
const operations = [
  { name: "Sales records", path: "/testing", icon: FiFileText, short: "Records", admin: true },
  { name: "Daily expenses", path: "/daily-spends", icon: FiCreditCard, admin: true },
  { name: "Inventory", path: "/inventory", icon: FiBox, short: "Stock", admin: true },
];

export default function AppLayout({ user, handleLogout }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const admin = !!user && adminEmails.includes(user.email);
  const allowed = list => list.filter(link => !link.admin || admin);
  const links = [...allowed(baseLinks), ...shops, ...allowed(operations)];
  const pageTitle = links.find(link => link.path === pathname)?.name || "AMB Sales";
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = e => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [open]);
  const nav = item => <NavLink key={item.path} to={item.path} onClick={() => setOpen(false)} className={({ isActive }) => "amb-navlink" + (isActive ? " selected" : "")}>
    {item.icon ? <item.icon /> : <span className={"amb-store-mark " + item.tone}>{item.initials}</span>}
    <span>{item.name}</span>
  </NavLink>;
  const mobileLinks = admin ? [baseLinks[0], baseLinks[1], operations[0], operations[2]] : [baseLinks[1], ...shops];
  if (!user) return <main className="amb-noauth"><Outlet /></main>;
  return <div className={"amb-layout" + (open ? " menu-open" : "")}>
    <aside className="amb-sidebar" aria-label="All pages">
      <div className="amb-brand"><span className="amb-logo">A.</span><div><strong>AMB Sales</strong><small>Operations workspace</small></div><button type="button" className="amb-menu-close amb-button" aria-label="Close navigation" onClick={() => setOpen(false)}><FiX /></button></div>
      <div className="amb-nav-section">Workspace</div>{allowed(baseLinks).map(nav)}
      <div className="amb-nav-section">Store sales</div>{shops.map(nav)}
      {!!allowed(operations).length && <><div className="amb-nav-section">Operations</div>{allowed(operations).map(nav)}</>}
      <div className="amb-account"><span className="amb-avatar">{(user.displayName || user.email || "U").slice(0, 2).toUpperCase()}</span><div><strong>{user.displayName || user.email}</strong><small>{admin ? "Administrator" : "Team member"}</small></div></div>
      <button type="button" className="amb-signout" onClick={handleLogout}><FiLogOut /> Sign out</button>
    </aside>
    {open && <button className="amb-scrim" aria-label="Close navigation" onClick={() => setOpen(false)} />}
    <main className="amb-main">
      <header className="amb-topbar"><span className="amb-mobile-logo amb-logo">A.</span><div className="amb-crumb"><span>Workspace / </span><strong>{pageTitle}</strong></div><ThemeButton /><span className="amb-avatar desktop-avatar">{(user.displayName || user.email || "U").slice(0, 2).toUpperCase()}</span></header>
      <div className={"amb-workspace" + (pathname.startsWith("/submit/") ? " amb-sales-workspace" : "")}><Outlet /></div>
    </main>
    <nav className="amb-bottom" aria-label="Mobile navigation">
      {mobileLinks.map(item => <NavLink key={item.path} to={item.path} className={({isActive}) => "amb-bottom-link" + (isActive || (item.path === "/shopSelection" && admin && pathname.startsWith("/submit/")) ? " selected" : "")}>
        {item.icon ? <item.icon /> : <span className={"amb-store-mark " + item.tone}>{item.initials}</span>}<span>{item.short || item.initials || item.name}</span>
      </NavLink>)}
      <button type="button" className="amb-bottom-link" aria-expanded={open} aria-label="Open all pages" onClick={() => setOpen(v => !v)}><FiMenu/><span>More</span></button>
    </nav>
  </div>;
}
