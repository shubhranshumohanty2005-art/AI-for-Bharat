import React from "react";
import { RouteSkeleton } from "@/components/common/RouteState";

export default function DashboardLoading() {
  return <RouteSkeleton title="Loading borrower dashboard..." cards={4} />;
}
