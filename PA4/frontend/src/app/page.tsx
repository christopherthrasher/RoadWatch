import { Suspense } from "react";
import { MapDashboard } from "@/components/dashboard/MapDashboard";

export default function Home() {
  return <Suspense fallback={<p>Loading map…</p>}><MapDashboard /></Suspense>;
}
