"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CloudUpload } from "lucide-react";

export default function Upload() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [id, setId] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    let timer: number;
    async function check() {
      try {
        const response = await fetch("/api/recordings/" + id, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error();
        const { status } = await response.json();
        if (controller.signal.aborted) return;
        if (status === "completed") {
          window.location.assign("/?recording_id=" + encodeURIComponent(id));
          return;
        }
        if (status === "failed") {
          setError("Processing failed. Check the video and GPS data, then try again.");
          setId("");
          setBusy(false);
          return;
        }
        if (status !== "pending" && status !== "processing") throw new Error();
        setMessage(status === "pending" ? "Uploaded. Waiting for the processor…" : "Scanning the drive for potholes…");
        timer = window.setTimeout(check, 2500);
      } catch {
        if (!controller.signal.aborted) setError("Uploaded, but the recording status is unavailable.");
      }
    }
    void check();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [id, retry]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setMessage("Uploading recording…");
    try {
      const response = await fetch("/api/recordings", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok || !result.id) {
        setError(typeof result.detail === "string" ? result.detail : "Check both files and try again.");
        setBusy(false);
        return;
      }
      setId(result.id);
    } catch {
      setError("Upload could not be confirmed. Check your connection.");
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-2xl px-5 py-10 sm:py-16">
      <h1 className="text-3xl font-bold">Upload a drive</h1>
      <p className="mt-2 text-main-other-text">Choose the MP4 or MOV video and GPS CSV from the same RouteKeep Cam recording. Keep their original filenames.</p>
      <form onSubmit={submit} className="mt-6 space-y-6 rounded-xl border border-main-border bg-main-surface p-6">
        {["video", "gps_csv"].map(name => (
          <label key={name} className="block text-sm font-semibold">
            {name === "video" ? "Road video (.mp4 or .mov)" : "GPS data (.csv)"}
            <input required disabled={busy} type="file" name={name} accept={name === "video" ? ".mp4,.mov" : ".csv"}
              className="mt-2 block w-full rounded-lg border border-main-border p-3 font-normal file:mr-3 file:cursor-pointer file:rounded-md file:bg-main-bg-secondary file:px-3 file:py-2 file:font-semibold" />
          </label>
        ))}
        <button disabled={busy} className="flex items-center gap-2 rounded-lg bg-main-primary px-5 py-3 font-semibold text-main-on-primary disabled:opacity-60">
          <CloudUpload aria-hidden size={20} /> Upload and scan
        </button>
        <p role="status" className={error ? "text-main-danger" : "text-main-other-text"}>{error || message}</p>
        {error && id && <button type="button" className="underline" onClick={() => {
          setError("");
          setRetry(n => n + 1);
        }}>Check status again</button>}
      </form>
    </section>
  );
}
