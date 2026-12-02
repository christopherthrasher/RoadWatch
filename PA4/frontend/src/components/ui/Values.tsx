import type { ReactNode } from "react";
import { type DetectionStatus, PLACEHOLDER_TEXT, STATUS_LABEL } from "@/lib/detections";
import type { AddressState } from "@/hooks/useAddress";

/**
 * Marks a field the API doesn't return yet. Keep using this (not a blank) so missing
 * data stays visible until the backend provides it. Search `TODO(api)` for the list.
 */
export function PlaceholderValue({ text = PLACEHOLDER_TEXT }: { text?: string }) {
  return (
    <span className="text-main-other-text italic" title="Waiting on backend data">
      {text}
    </span>
  );
}

/** Renders `value`, or the placeholder when it is null/empty. */
export function Value({ value }: { value: ReactNode | null | undefined }) {
  return value === null || value === undefined || value === "" ? <PlaceholderValue /> : <>{value}</>;
}

export function StatusBadge({ status }: { status: DetectionStatus }) {
  const styles =
    status === "verified" ? "bg-main-accent text-main-primary" : "bg-main-warning-soft text-main-warning-text";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

/** Image slot shown until detections include an image. */
export function ImagePlaceholder({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 bg-main-bg-secondary text-center text-sm text-main-other-text ${className}`}
    >
      <svg viewBox="0 0 24 24" className="size-8 opacity-60" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="9" cy="10" r="2" />
        <path d="m21 16-5-5-9 9" />
      </svg>
      <PlaceholderValue text="Image not available yet" />
    </div>
  );
}

/** Shows one part of a reverse-geocoded address, with loading/failure states. */
export function AddressText({ lookup, field }: { lookup: AddressState; field: "road" | "formatted" }) {
  switch (lookup.status) {
    case "loading":
      return <span className="animate-pulse text-main-other-text">Looking up…</span>;
    case "error":
      return <PlaceholderValue text="Address lookup unavailable" />;
    case "none":
      return <PlaceholderValue text="No street address here" />;
    case "found":
      return lookup.address[field] ? <>{lookup.address[field]}</> : <PlaceholderValue text="No street address here" />;
  }
}
