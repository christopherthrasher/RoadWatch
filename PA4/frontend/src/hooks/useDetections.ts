"use client";

import { useCallback, useEffect, useState } from "react";
import { type ApiDetection, type Detection, toDetection } from "@/lib/detections";

interface DetectionsState {
  detections: Detection[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/** Loads all detections through the Next API proxy (`/api/detections`). */
export function useDetections(recording: string | null): DetectionsState {
  const [detections, setDetections] = useState<Detection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const query = recording ? "?recording_id=" + encodeURIComponent(recording) : "";
    fetch("/api/detections" + query, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Request failed (${response.status})`);
        const rows = (await response.json()) as ApiDetection[];
        setDetections(rows.map(toDetection));
        setError(null);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Error fetching detections:", err);
        setError("Couldn't load detections. The data service may be offline.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [attempt, recording]);

  const reload = useCallback(() => {
    setLoading(true);
    setAttempt((n) => n + 1);
  }, []);

  return { detections, loading, error, reload };
}
