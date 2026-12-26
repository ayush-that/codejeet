"use client";

import { useSyncExternalStore } from "react";
import LeetCodeDashboard from "@/components/LeetCodeDashboard";
import type { DashboardInitialSnapshot } from "@/lib/dashboard/initial-shared";
import {
  subscribeToDashboard,
  getDashboardSnapshot,
  getDashboardServerSnapshot,
  retryDashboard,
} from "@/lib/dashboard-store";

export default function DashboardClient({
  initialSnapshot = null,
}: {
  initialSnapshot?: DashboardInitialSnapshot | null;
}) {
  const { data, loading, error } = useSyncExternalStore(
    subscribeToDashboard,
    getDashboardSnapshot,
    getDashboardServerSnapshot
  );

  return (
    <div className="container mx-auto py-8">
      <LeetCodeDashboard
        index={data}
        loading={loading}
        error={error}
        onRetry={retryDashboard}
        initialSnapshot={initialSnapshot}
      />
    </div>
  );
}
