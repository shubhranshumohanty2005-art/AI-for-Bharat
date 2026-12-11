import React from "react";
import { RouteSkeleton } from "@/components/common/RouteState";

export default function OfficerLoading() {
  return <RouteSkeleton title="Loading officer portal..." cards={4} />;
}
