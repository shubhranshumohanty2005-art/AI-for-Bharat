import type { AiTier, AuditAction, AuditActorType, AuditEvent, Role } from "@/lib/contracts";
import {
  appendAuditEvent,
  appendAuditEventsBatch,
  queryAuditEventsFromStore,
  type AuditQueryFilters,
} from "@/lib/db/store";
export { maskActorRef, maskTextPii, sanitizeMetadata, sha256Hex } from "@/lib/audit/sanitize";

export interface WriteAuditEventInput {
  actorType: AuditActorType;
  actorRef: string;
  role: Role;
  action: AuditAction;
  caseId?: string | null;
  modelTier?: AiTier | "none";
  confidence?: number | null;
  inputHash?: string | null;
  outputSummary?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Append-only audit writer.
 * Update and delete operations are intentionally absent from this module
 * and blocked at PostgreSQL level by `prevent_audit_log_mutation()` trigger.
 */
export async function writeAuditEvent(input: WriteAuditEventInput): Promise<AuditEvent> {
  return appendAuditEvent(input);
}

/**
 * Append-only batch audit writer for routes emitting multiple audit records.
 */
export async function writeAuditEventsBatch(
  inputs: readonly WriteAuditEventInput[]
): Promise<AuditEvent[]> {
  return appendAuditEventsBatch(inputs);
}

/**
 * Read-only audit query for admin endpoints.
 */
export async function queryAuditEvents(filters: AuditQueryFilters): Promise<{
  events: AuditEvent[];
  total: number;
  page: number;
  limit: number;
}> {
  return queryAuditEventsFromStore(filters);
}
