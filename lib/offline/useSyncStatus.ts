"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SyncStatus } from "@/lib/contracts";
import { getAuthHeaders } from "@/lib/api/userClient";
import {
  enqueue as queueEnqueue,
  flush as queueFlush,
  getQueueCounts,
  retryFailed as queueRetryFailed,
  subscribeQueue,
  type EnqueueOptions,
  type FlushOptions,
  type FlushResult,
  type QueuedMutation,
} from "./queue";

export interface UseSyncStatusResult {
  status: SyncStatus;
  pendingCount: number;
  failedCount: number;
  online: boolean;
  enqueue: (
    url: string,
    method: string,
    body?: unknown,
    headers?: Record<string, string>,
    options?: EnqueueOptions & { autoFlush?: boolean }
  ) => Promise<QueuedMutation>;
  flush: (options?: FlushOptions) => Promise<FlushResult>;
  retry: (options?: FlushOptions) => Promise<FlushResult>;
}

function deriveStatus(params: {
  isFlushing: boolean;
  pendingCount: number;
  failedCount: number;
  justSent: boolean;
}): SyncStatus {
  if (params.isFlushing) return "sending";
  if (params.failedCount > 0) return "failed";
  if (params.pendingCount > 0) return "saved-offline";
  if (params.justSent) return "sent";
  return "idle";
}

function toHeaderRecord(headersInit: HeadersInit | undefined): Record<string, string> {
  if (!headersInit) return {};
  if (headersInit instanceof Headers) {
    return Object.fromEntries(headersInit.entries());
  }
  if (Array.isArray(headersInit)) {
    return Object.fromEntries(headersInit);
  }
  return { ...headersInit };
}

export function useSyncStatus(): UseSyncStatusResult {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [failedCount, setFailedCount] = useState<number>(0);
  const [isFlushing, setIsFlushing] = useState<boolean>(false);
  const [justSent, setJustSent] = useState<boolean>(false);
  const sentTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshCounts = useCallback(async () => {
    const counts = await getQueueCounts();
    setPendingCount(counts.pending);
    setFailedCount(counts.failed);
  }, []);

  const markSentBriefly = useCallback(() => {
    if (sentTimerRef.current) {
      clearTimeout(sentTimerRef.current);
    }
    setJustSent(true);
    sentTimerRef.current = setTimeout(() => {
      setJustSent(false);
    }, 4000);
  }, []);

  const flush = useCallback(
    async (options?: FlushOptions): Promise<FlushResult> => {
      setIsFlushing(true);
      try {
        const counts = await getQueueCounts();
        if (counts.pending === 0) {
          await refreshCounts();
          return {
            sent: 0,
            failed: 0,
            deadLettered: 0,
            skippedBecauseLocked: false,
          };
        }

        // Refresh Firebase ID token before replaying queued mutations
        const freshAuthHeaders = await getAuthHeaders();
        const baseFetch = options?.fetchImpl ?? globalThis.fetch;
        const fetchWithFreshAuth: typeof fetch = async (input, init) => {
          const mergedHeaders = toHeaderRecord(init?.headers);
          delete mergedHeaders["x-demo-user"];
          delete mergedHeaders["x-demo-role"];
          if (freshAuthHeaders.Authorization) {
            mergedHeaders["Authorization"] = freshAuthHeaders.Authorization;
          }
          return baseFetch(input, {
            ...init,
            headers: mergedHeaders,
          });
        };

        const result = await queueFlush({
          ...options,
          fetchImpl: fetchWithFreshAuth,
        });
        await refreshCounts();
        if (result.sent > 0 && result.failed === 0 && result.deadLettered === 0) {
          markSentBriefly();
        }
        return result;
      } finally {
        setIsFlushing(false);
      }
    },
    [markSentBriefly, refreshCounts]
  );

  const enqueue = useCallback(
    async (
      url: string,
      method: string,
      body?: unknown,
      headers?: Record<string, string>,
      options?: EnqueueOptions & { autoFlush?: boolean }
    ): Promise<QueuedMutation> => {
      setJustSent(false);
      const authHeaders = await getAuthHeaders();
      const mergedHeaders: Record<string, string> = {
        ...authHeaders,
        ...(headers ?? {}),
      };
      delete mergedHeaders["x-demo-user"];
      delete mergedHeaders["x-demo-role"];

      const item = await queueEnqueue(url, method, body, mergedHeaders, options);
      await refreshCounts();
      if (
        options?.autoFlush !== false &&
        (typeof navigator === "undefined" || navigator.onLine)
      ) {
        void flush();
      }
      return item;
    },
    [flush, refreshCounts]
  );

  const retry = useCallback(
    async (options?: FlushOptions): Promise<FlushResult> => {
      await queueRetryFailed();
      await refreshCounts();
      return flush({ ...options, forceIgnoreBackoff: true });
    },
    [flush, refreshCounts]
  );

  useEffect(() => {
    void refreshCounts();
    const unsubscribe = subscribeQueue(() => {
      void refreshCounts();
    });

    const handleOnline = () => {
      setOnline(true);
      void flush();
    };
    const handleOffline = () => {
      setOnline(false);
    };

    if (typeof window !== "undefined") {
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
    }

    return () => {
      unsubscribe();
      if (typeof window !== "undefined") {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      }
      if (sentTimerRef.current) {
        clearTimeout(sentTimerRef.current);
      }
    };
  }, [flush, refreshCounts]);

  const status = deriveStatus({
    isFlushing,
    pendingCount,
    failedCount,
    justSent,
  });

  return {
    status,
    pendingCount,
    failedCount,
    online,
    enqueue,
    flush,
    retry,
  };
}
