import React from "react";
import { RouteSkeleton } from "@/components/common/RouteState";

export default function AdminLoading() {
  return <RouteSkeleton title="Loading admin console..." cards={4} />;
}
