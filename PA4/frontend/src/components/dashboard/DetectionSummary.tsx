"use client";

import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { type Detection, formatConfidence, formatDateTime, formatLatLng } from "@/lib/detections";
import { useAddress } from "@/hooks/useAddress";
import { AddressText, ImagePlaceholder, StatusBadge, Value } from "@/components/ui/Values";

interface DetectionSummaryProps {
  detection: Detection;
  onClose: () => void;
}

/** Side panel / bottom sheet content for the selected marker. */
export function DetectionSummary({ detection: d, onClose }: DetectionSummaryProps) {
  // Coordinates → address. API values win once the backend stores them.
  const lookup = useAddress(d.latitude, d.longitude);
  const geocoded = lookup.status === "found" ? lookup.address : null;
  const locality = d.locality ?? geocoded?.locality ?? null;

  const rows: [string, React.ReactNode][] = [
    ["Confidence", <Value key="c" value={formatConfidence(d.confidence)} />],
    ["Status", <StatusBadge key="s" status={d.status} /> /* TODO(api): real review status */],
    ["Detected", <Value key="d" value={formatDateTime(d.detectedAt)} />],
    [
      "Location",
      <span key="l">
        {formatLatLng(d.latitude, d.longitude)}
        {locality && <span className="text-main-other-text"> ({locality})</span>}
      </span>,
    ],
    ["Road", d.road ? d.road : <AddressText key="r" lookup={lookup} field="road" />],
    ["Address", <AddressText key="a" lookup={lookup} field="formatted" />],
    ["Issue type", <Value key="i" value={d.issueType} /> /* TODO(api) */],
    ["Source", <Value key="so" value={d.source} /> /* TODO(api) */],
    ["Notes", <Value key="n" value={d.notes} /> /* TODO(api) */],
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
        <h2 className="text-xl font-bold">{d.label}</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1.5 text-main-other-text hover:bg-main-bg-secondary hover:text-main-text focus:outline-none focus-visible:ring-2 focus-visible:ring-main-primary"
          aria-label="Close details"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5">
        {d.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- image host not known until the API ships
          <img src={d.imageUrl} alt={`Road surface at ${d.label}`} className="aspect-[2/1] w-full rounded-lg object-cover md:aspect-video" />
        ) : (
          <ImagePlaceholder className="aspect-[2/1] w-full rounded-lg md:aspect-video" />
        )}

        <dl className="mt-4 divide-y divide-main-border text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[6.5rem_1fr] gap-3 py-2.5">
              <dt className="text-main-other-text">{label}</dt>
              <dd className="min-w-0 font-medium break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="border-t border-main-border p-4">
        <Link
          href={`/detections/${d.id}`}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-main-primary px-4 py-2.5 text-sm font-semibold text-main-on-primary hover:bg-main-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-main-primary focus-visible:ring-offset-2"
        >
          View details <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
