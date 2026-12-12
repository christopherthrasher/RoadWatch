import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BackendUnavailableError, getDetection } from "@/lib/backend";
import { type Address, reverseGeocode, roundCoordinate } from "@/lib/geocode";
import {
  type Detection,
  detectionLabel,
  formatConfidence,
  formatCoordinate,
  formatDateTime,
  formatVideoTime,
} from "@/lib/detections";
import { ImagePlaceholder, PlaceholderValue, StatusBadge, Value } from "@/components/ui/Values";

export default function DetectionDetailsPage({ params }: PageProps<"/detections/[id]">) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
      <Suspense fallback={<DetailsSkeleton />}>
        <DetectionDetails params={params} />
      </Suspense>

      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-lg bg-main-primary px-5 py-2.5 text-sm font-semibold text-main-on-primary hover:bg-main-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-main-primary focus-visible:ring-offset-2"
        >
          <ArrowLeft className="size-4" aria-hidden /> Back to map
        </Link>
      </div>
    </div>
  );
}

async function DetectionDetails({ params }: Pick<PageProps<"/detections/[id]">, "params">) {
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  let detection: Detection | null;
  try {
    detection = await getDetection(id);
  } catch (error) {
    if (!(error instanceof BackendUnavailableError)) throw error;
    return (
      <>
        <Heading label={detectionLabel(id)} />
        <p role="alert" className="rounded-xl bg-main-danger-soft p-4 text-sm text-main-danger">
          Couldn&apos;t load this detection. The data service may be offline. Try again shortly.
        </p>
      </>
    );
  }
  if (!detection) notFound();

  const d = detection;

  // Coordinates → address (cached server-side). API values win once the backend stores them.
  let address: Address | null = null;
  let addressFailed = false;
  try {
    address = await reverseGeocode(roundCoordinate(d.latitude), roundCoordinate(d.longitude));
  } catch (error) {
    console.error("Reverse geocoding failed:", error);
    addressFailed = true;
  }
  const noAddress = <PlaceholderValue text={addressFailed ? "Address lookup unavailable" : "No street address here"} />;

  const rows: [string, React.ReactNode][] = [
    ["Latitude", formatCoordinate(d.latitude)],
    ["Longitude", formatCoordinate(d.longitude)],
    ["Address", address?.formatted || noAddress],
    ["Road", d.road ?? (address?.road || noAddress)],
    ["Captured", <Value key="c" value={formatDateTime(d.detectedAt)} />],
    ["Video time", <Value key="v" value={formatVideoTime(d.videoTimestamp)} /> /* TODO(api) */],
    ["Confidence", <Value key="cf" value={formatConfidence(d.confidence)} />],
    ["GPS accuracy", <Value key="g" value={d.gpsAccuracy !== null ? `${d.gpsAccuracy} m` : null} /> /* TODO(api) */],
    ["Model version", <Value key="m" value={d.modelVersion} /> /* TODO(api) */],
    ["Recording", <Value key="r" value={d.recordingId} />],
    ["Status", <StatusBadge key="s" status={d.status} /> /* TODO(api) */],
  ];

  return (
    <>
      <Heading label={d.label} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* ---- Evidence image ---- */}
        <figure className="overflow-hidden rounded-xl border border-main-border bg-main-surface">
          <div className="relative">
            {d.imageUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- TODO(api): switch to next/image once the image host is known */}
                <img src={d.imageUrl} alt={`Road surface at ${d.label}`} className="aspect-video w-full object-cover" />
                {d.boundingBox && (
                  <div
                    className="absolute border-2 border-main-success"
                    style={{
                      left: `${d.boundingBox.x * 100}%`,
                      top: `${d.boundingBox.y * 100}%`,
                      width: `${d.boundingBox.width * 100}%`,
                      height: `${d.boundingBox.height * 100}%`,
                    }}
                  >
                    <span className="absolute -top-6 left-0 rounded-sm bg-main-success px-1.5 py-0.5 text-xs font-semibold text-white">
                      {d.boundingBox.label}
                    </span>
                  </div>
                )}
              </>
            ) : (
              <ImagePlaceholder className="aspect-video w-full" />
            )}
          </div>
          {!d.boundingBox && (
            <figcaption className="border-t border-main-border px-4 py-2 text-xs">
              {/* TODO(api): bounding box overlay */}
              <span className="text-main-other-text">Detection box: </span>
              <PlaceholderValue />
            </figcaption>
          )}
        </figure>

        {/* ---- Metadata ---- */}
        <section className="h-fit rounded-xl border border-main-border bg-main-surface" aria-labelledby="metadata-heading">
          <h2 id="metadata-heading" className="border-b border-main-border px-5 py-3 text-lg font-bold">
            Metadata
          </h2>
          <dl className="divide-y divide-main-border px-5 text-sm">
            {rows.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[7.5rem_1fr] gap-3 py-2.5">
                <dt className="text-main-other-text">{label}</dt>
                <dd className="min-w-0 font-medium break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}

function Heading({ label }: { label: string }) {
  return (
    <div>
      <h1 className="text-2xl font-bold sm:text-3xl">Detection Details</h1>
      <p className="text-lg font-semibold text-main-other-text">{label}</p>
    </div>
  );
}

function DetailsSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-label="Loading detection">
      <div className="space-y-2">
        <div className="h-8 w-64 rounded bg-main-bg-secondary" />
        <div className="h-5 w-24 rounded bg-main-bg-secondary" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="aspect-video rounded-xl bg-main-bg-secondary" />
        <div className="h-80 rounded-xl bg-main-bg-secondary" />
      </div>
    </div>
  );
}
