"use client";

import { Suspense } from "react";
import Link from "next/link";
import { Disclosure, DisclosureButton, DisclosurePanel } from "@headlessui/react";
import { Menu as MenuIcon, X } from "lucide-react";
import { AccountMenu } from "@/components/AccountMenu";
import { ActiveNavLinks, NavLinkList } from "@/components/NavLinks";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Logo } from "@/components/Logo";

/** Top bar with a menu button for phones and tablets (hidden on desktop). */
export function DisclosureClient() {
  return (
    <Disclosure as="header" className="sticky top-0 z-40 bg-main-sidebar text-white shadow-md lg:hidden">
      {({ open }) => (
        <>
          <div className="flex h-14 items-center gap-1 px-3 sm:px-4">
            <DisclosureButton
              className="-ml-1 rounded-md p-2 text-main-sidebar-text hover:bg-main-sidebar-active hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-main-primary"
              aria-label={open ? "Close menu" : "Open menu"}
            >
              {open ? <X className="size-6" aria-hidden /> : <MenuIcon className="size-6" aria-hidden />}
            </DisclosureButton>
            <Link href="/" className="ml-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-main-primary">
              <Logo />
            </Link>
            <div className="ml-auto flex items-center gap-1">
              <ThemeToggle className="text-main-sidebar-text hover:bg-main-sidebar-active hover:text-white" />
              <AccountMenu compact />
            </div>
          </div>

          <DisclosurePanel as="nav" aria-label="Main navigation" className="border-t border-main-sidebar-active px-3 pt-2 pb-4">
            <Suspense fallback={<NavLinkList pathname={null} inDisclosure />}>
              <ActiveNavLinks inDisclosure />
            </Suspense>
          </DisclosurePanel>
        </>
      )}
    </Disclosure>
  );
}
