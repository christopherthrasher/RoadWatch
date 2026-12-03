"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CloseButton } from "@headlessui/react";
import { ClipboardCheck, CloudUpload, Map as MapIcon, Wrench } from "lucide-react";

export const NAV_ITEMS = [
  { href: "/", text: "Map", icon: MapIcon },
  { href: "/upload", text: "Upload", icon: CloudUpload },
  { href: "/review", text: "Review", icon: ClipboardCheck },
  { href: "/maintenance", text: "Maintenance", icon: Wrench },
] as const;

function isActive(href: string, pathname: string | null) {
  if (!pathname) return false;
  // Detection details belong to the Map section.
  if (href === "/") return pathname === "/" || pathname.startsWith("/detections");
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface NavLinkListProps {
  pathname: string | null;
  /** Inside the mobile Disclosure, so links close the menu on click. */
  inDisclosure?: boolean;
}

export function NavLinkList({ pathname, inDisclosure = false }: NavLinkListProps) {
  return (
    <ul className="flex flex-col gap-1">
      {NAV_ITEMS.map(({ href, text, icon: Icon }) => {
        const active = isActive(href, pathname);
        const className = `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-main-primary ${
          active
            ? "bg-main-sidebar-active text-white"
            : "text-main-sidebar-text hover:bg-main-sidebar-active/60 hover:text-white"
        }`;
        const content = (
          <>
            <Icon className="size-5 shrink-0" aria-hidden />
            {text}
          </>
        );
        return (
          <li key={href}>
            {inDisclosure ? (
              <CloseButton as={Link} href={href} className={className} aria-current={active ? "page" : undefined}>
                {content}
              </CloseButton>
            ) : (
              <Link href={href} className={className} aria-current={active ? "page" : undefined}>
                {content}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Reads the current path to highlight the active link. Must sit inside <Suspense>
 * because dynamic routes (/detections/[id]) don't know the path at prerender time.
 */
export function ActiveNavLinks({ inDisclosure = false }: { inDisclosure?: boolean }) {
  const pathname = usePathname();
  return <NavLinkList pathname={pathname} inDisclosure={inDisclosure} />;
}
