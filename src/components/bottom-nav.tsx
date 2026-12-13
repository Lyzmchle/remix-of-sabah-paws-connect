import { Link } from "@tanstack/react-router";
import { ClipboardList, Home, LayoutDashboard, PawPrint, Store, Tags, User } from "lucide-react";

import type { AppRole } from "@/lib/queries";

const OWNER_TABS = [
  { to: "/home", label: "Home", hint: "Browse pets and businesses", icon: Home },
  { to: "/pets", label: "Pets", hint: "Your pets and vaccinations", icon: PawPrint },
  { to: "/requests", label: "Requests", hint: "Track what you sent", icon: ClipboardList },
  { to: "/profile", label: "Profile", hint: "Your account", icon: User },
] as const;

const BUSINESS_TABS = [
  { to: "/dashboard", label: "Dashboard", hint: "Today's overview", icon: LayoutDashboard },
  { to: "/shop-listings", label: "Listings", hint: "Pets for adoption", icon: Tags },
  { to: "/shop-requests", label: "Requests", hint: "Incoming requests", icon: ClipboardList },
  { to: "/shop-profile", label: "Profile", hint: "Shop details and services", icon: Store },
] as const;

export function BottomNav({ role }: { role: AppRole }) {
  const tabs = role === "business" ? BUSINESS_TABS : OWNER_TABS;
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur-sm"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-4">
        {tabs.map(({ to, label, hint, icon: Icon }) => (
          <li key={to}>
            <Link
              to={to}
              title={hint}
              className="flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-bold text-muted-foreground"
              activeProps={{ className: "text-primary", "aria-current": "page" }}
            >
              <Icon className="size-6" aria-hidden="true" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
