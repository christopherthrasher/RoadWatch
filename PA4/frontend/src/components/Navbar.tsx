import { Suspense } from "react";
import Link from "next/link";
import { AccountMenu } from "@/components/AccountMenu";
import { DisclosureClient } from "@/components/DisclosureClient";
import { Logo } from "@/components/Logo";
import { ActiveNavLinks, NavLinkList } from "@/components/NavLinks";
import { ThemeToggle } from "@/components/ThemeToggle";

/** Desktop (lg+): fixed navy sidebar. */
export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-main-sidebar px-4 py-6 lg:flex">
      <Link href="/" className="mb-8 px-3 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-main-primary">
        <Logo />
      </Link>
      <nav aria-label="Main navigation">
        <Suspense fallback={<NavLinkList pathname={null} />}>
          <ActiveNavLinks />
        </Suspense>
      </nav>
    </aside>
  );
}

/** Desktop header bar (account + theme) and the phone/tablet top bar. */
export function TopBar() {
  return (
    <>
      <header className="sticky top-0 z-40 hidden h-16 shrink-0 items-center justify-end gap-2 border-b border-main-border bg-main-surface px-6 lg:flex">
        <ThemeToggle className="text-main-other-text hover:bg-main-bg-secondary hover:text-main-text" />
        <AccountMenu />
      </header>
      <DisclosureClient />
    </>
  );
}
