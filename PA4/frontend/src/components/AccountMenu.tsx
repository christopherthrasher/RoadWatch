"use client";

import { Menu, MenuButton, MenuItem, MenuItems, MenuSeparator } from "@headlessui/react";
import { ChevronDown, LogIn, LogOut, Settings, UserPlus } from "lucide-react";

/**
 * Mock account menu. TODO(auth): replace the fixed user and wire these actions
 * once login/sign-up exist.
 */
const MOCK_USER = { name: "Jordan Diaz", initials: "JD", email: "jordan@example.com" };

const ITEMS = [
  { label: "Settings", icon: Settings },
  { label: "Log in", icon: LogIn },
  { label: "Sign up", icon: UserPlus },
] as const;

const itemClass =
  "flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm text-main-text data-focus:bg-main-bg-secondary";

interface AccountMenuProps {
  /** On the dark mobile top bar, hide the name and use light text. */
  compact?: boolean;
}

export function AccountMenu({ compact = false }: AccountMenuProps) {
  return (
    <Menu>
      <MenuButton
        className={`flex items-center gap-2 rounded-full p-0.5 pr-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-main-primary ${
          compact ? "text-white" : "text-main-text hover:bg-main-bg-secondary sm:pr-2"
        }`}
        aria-label="Account menu"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-main-accent text-xs font-bold text-main-primary">
          {MOCK_USER.initials}
        </span>
        {!compact && <span className="hidden text-sm font-medium sm:inline">{MOCK_USER.name}</span>}
        {!compact && <ChevronDown className="hidden size-4 text-main-other-text sm:block" aria-hidden />}
      </MenuButton>

      <MenuItems
        anchor={{ to: "bottom end", gap: 8 }}
        className="z-50 w-56 rounded-xl border border-main-border bg-main-surface p-1.5 shadow-xl focus:outline-none"
      >
        <div className="px-3 py-2">
          <p className="text-sm font-semibold text-main-text">{MOCK_USER.name}</p>
          <p className="truncate text-xs text-main-other-text">{MOCK_USER.email}</p>
        </div>
        <MenuSeparator className="my-1 h-px bg-main-border" />
        {ITEMS.map(({ label, icon: Icon }) => (
          <MenuItem key={label}>
            {/* TODO(auth): navigate / call auth action */}
            <button type="button" className={itemClass}>
              <Icon className="size-4 text-main-other-text" aria-hidden />
              {label}
            </button>
          </MenuItem>
        ))}
        <MenuSeparator className="my-1 h-px bg-main-border" />
        <MenuItem>
          {/* TODO(auth): sign out */}
          <button type="button" className={`${itemClass} text-main-danger`}>
            <LogOut className="size-4" aria-hidden />
            Log out
          </button>
        </MenuItem>
      </MenuItems>
    </Menu>
  );
}
