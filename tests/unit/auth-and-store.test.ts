// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase-admin/app", async (importOriginal) => {
  if (process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    return importOriginal();
  }
  const mod = await import("./helpers/firebaseTestMock");
  return mod.createFirebaseAdminAppMock();
});

vi.mock("firebase-admin/auth", async (importOriginal) => {
  if (process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    return importOriginal();
  }
  const mod = await import("./helpers/firebaseTestMock");
  return mod.createFirebaseAdminAuthMock();
});

vi.mock("firebase-admin/firestore", async (importOriginal) => {
  if (process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    return importOriginal();
  }
  const mod = await import("./helpers/firebaseTestMock");
  return mod.createFirebaseAdminFirestoreMock();
});

import {
  AppError,
  assertCaseOwnership,
  authenticateRequest,
  requireAuth,
} from "@/lib/auth/session";
import {
  appendAuditEvent,
  consumeRateLimitBucket,
  ensureUser,
  getCaseWithDetails,
  getIdempotencyRecord,
  getUserById,
  listCasesForUser,
  queryAuditEventsFromStore,
  saveIdempotencyRecord,
} from "@/lib/db/store";
import { GET as getHealth } from "@/app/api/health/route";
import { POST as postProfile, PATCH as patchProfile } from "@/app/api/auth/profile/route";
import { GET as getAdminOverview, PATCH as patchAdminOverview } from "@/app/api/admin/overview/route";
import { POST as postStaffEvent } from "@/app/api/auth/staff-event/route";
import { POST as postConsent } from "@/app/api/consent/route";
import { POST as postConsentWithdraw } from "@/app/api/consent/withdraw/route";
import { POST as postProfileBuild } from "@/app/api/profile/build/route";
import { POST as postReferrals } from "@/app/api/referrals/route";
import { POST as postOfficerDecision } from "@/app/api/officer/decision/route";
import {
  formatFirebaseAuthError,
  shouldUseClientEmulators,
} from "@/lib/firebase/client";
import {
  getFirebaseAdminApp,
  getMissingProductionEnvVars,
  isEmulatorMode,
} from "@/lib/firebase/admin";
import { resolveOfficerSession } from "@/app/officer/_lib/auth";
import { checkAndSanitizeProdEnv } from "../../scripts/check-prod-env.mjs";
import { generateStrongPassword } from "../../scripts/create-staff";
import {
  TEST_ADMIN_EMAIL,
  TEST_OFFICER_EMAIL,
  TEST_USER_EMAIL,
} from "../fixtures/emulator-seed";
import {
  createTestIdToken,
  getSeededBearerToken,
  resetTestStore,
  setupFirebaseTestEnv,
} from "./helpers/firebaseTestMock";

function reqWithHeaders(
  url: string,
  headersObj: Record<string, string>,
  body?: unknown
): Request {
  const headers = new Headers(headersObj);
  if (body !== undefined) {
    headers.set("content-type", "application/json");
  }
  return new Request(url, {
    method: body !== undefined ? "POST" : "GET",
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("Firebase Auth Middleware & Custom Claims", () => {
  const origEnv = { ...process.env };

  beforeEach(async () => {
    setupFirebaseTestEnv();
    await resetTestStore();
  });

  afterEach(() => {
    process.env = { ...origEnv };
  });

  it("rejects missing, malformed, and legacy demo auth headers with 401", async () => {
    await expect(
      authenticateRequest(reqWithHeaders("http://localhost/api/cases", {}))
    ).rejects.toMatchObject({ status: 401, code: "UNAUTHORIZED" });

    await expect(
      authenticateRequest(
        reqWithHeaders("http://localhost/api/cases", {
          authorization: "Basic dXNlcjpwYXNz",
        })
      )
    ).rejects.toMatchObject({ status: 401, code: "UNAUTHORIZED" });

    await expect(
      authenticateRequest(
        reqWithHeaders("http://localhost/api/cases", {
          authorization: "Bearer   ",
        })
      )
    ).rejects.toMatchObject({ status: 401, code: "UNAUTHORIZED" });

    await expect(
      authenticateRequest(
        reqWithHeaders("http://localhost/api/cases", {
          "x-demo-user": "user-test-1",
          "x-demo-role": "user",
        })
      )
    ).rejects.toMatchObject({ status: 401, code: "UNAUTHORIZED" });

    await expect(
      authenticateRequest(
        reqWithHeaders("http://localhost/api/cases", {
          cookie: "creditsetu_demo_session=%7B%22userId%22%3A%22user-test-1%22%7D",
        })
      )
    ).rejects.toMatchObject({ status: 401, code: "UNAUTHORIZED" });
  });

  it("rejects expired or invalid Firebase ID tokens with 401 errors.invalid_token", async () => {
    const expired = createTestIdToken("user-test-1", "user", {
      errorCode: "auth/id-token-expired",
    });
    await expect(
      authenticateRequest(
        reqWithHeaders("http://localhost/api/cases", {
          authorization: `Bearer ${expired}`,
        })
      )
    ).rejects.toMatchObject({
      status: 401,
      code: "UNAUTHORIZED",
      messageKey: "errors.invalid_token",
    });

    const malformed = createTestIdToken("unknown", "user", {
      errorCode: "auth/argument-error",
    });
    await expect(
      authenticateRequest(
        reqWithHeaders("http://localhost/api/cases", {
          authorization: `Bearer ${malformed}`,
        })
      )
    ).rejects.toMatchObject({
      status: 401,
      code: "UNAUTHORIZED",
      messageKey: "errors.invalid_token",
    });
  });

  it("verifies Firebase ID token claims, defaults missing role claim to user, and ensures user doc", async () => {
    const newUid = "firebase-new-borrower-uid";
    const noClaimToken = createTestIdToken(newUid, undefined, {
      email: "new.borrower@example.com",
      includeRoleClaim: false,
    });

    const session = await authenticateRequest(
      reqWithHeaders("http://localhost/api/cases", {
        authorization: `Bearer ${noClaimToken}`,
      })
    );
    expect(session.userId).toBe(newUid);
    expect(session.role).toBe("user");
    expect(session.authMode).toBe("firebase");
    expect(session.maskedRef).toBeTruthy();

    const persisted = await getUserById(newUid);
    expect(persisted).not.toBeNull();
    expect(persisted?.role).toBe("user");

    const officerToken = getSeededBearerToken("officer-test-1");
    const officerSession = await requireAuth(
      reqWithHeaders("http://localhost/api/officer/queue", {
        authorization: `Bearer ${officerToken}`,
      }),
      ["officer", "admin"]
    );
    expect(officerSession.role).toBe("officer");
    expect(officerSession.authMode).toBe("firebase");
  });

  it("enforces role claims (403 FORBIDDEN) and IDOR ownership guards", async () => {
    const userToken = getSeededBearerToken("user-test-1");
    const officerToken = getSeededBearerToken("officer-test-1");
    const adminToken = getSeededBearerToken("admin-test-1");

    await expect(
      requireAuth(
        reqWithHeaders("http://localhost/api/officer/queue", {
          authorization: `Bearer ${userToken}`,
        }),
        ["officer", "admin"]
      )
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });

    await expect(
      requireAuth(
        reqWithHeaders("http://localhost/api/admin/audit", {
          authorization: `Bearer ${officerToken}`,
        }),
        ["admin"]
      )
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });

    const userSession = await authenticateRequest(
      reqWithHeaders("http://localhost/api/cases", {
        authorization: `Bearer ${userToken}`,
      })
    );
    expect(() => assertCaseOwnership(userSession, "user-test-1")).not.toThrow();
    expect(() => assertCaseOwnership(userSession, "user-test-2")).toThrow(AppError);

    try {
      assertCaseOwnership(userSession, "user-test-2");
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).status).toBe(403);
      expect((err as AppError).messageKey).toBe("errors.idor_forbidden");
    }

    const adminSession = await authenticateRequest(
      reqWithHeaders("http://localhost/api/admin/audit", {
        authorization: `Bearer ${adminToken}`,
      })
    );
    expect(() => assertCaseOwnership(adminSession, "user-test-2")).not.toThrow();
  });
});

describe("Firestore Repository & Transactional Operations", () => {
  const origEnv = { ...process.env };

  beforeEach(async () => {
    setupFirebaseTestEnv();
    process.env.RATE_LIMIT_PER_MIN = "60";
    await resetTestStore();
  });

  afterEach(() => {
    process.env = { ...origEnv };
  });

  it("ensureUser creates and returns user idempotently", async () => {
    const created = await ensureUser({
      id: "uid-repo-test-1",
      role: "user",
      maskedRef: "usr_***t1",
      preferredLang: "or",
      personaRef: "gig-rider",
    });
    expect(created.id).toBe("uid-repo-test-1");
    expect(created.preferredLang).toBe("or");

    const second = await ensureUser({
      id: "uid-repo-test-1",
      role: "admin",
      maskedRef: "usr_***t1",
      preferredLang: "en",
      personaRef: null,
    });
    // Existing user is returned without escalating role
    expect(second.role).toBe("user");
  });

  it("runs consent -> profile -> referral -> consent withdrawal transaction atomically", async () => {
    const user1Token = getSeededBearerToken("user-test-1");
    const user2Token = getSeededBearerToken("user-test-2");
    const officerToken = getSeededBearerToken("officer-test-1");

    // Create consent & case
    const cRes = await postConsent(
      reqWithHeaders(
        "http://localhost/api/consent",
        { authorization: `Bearer ${user1Token}` },
        {
          scopes: ["upi_summary", "ledger"],
          purpose: "Firestore transaction integrity test",
          lang: "hi",
          personaRef: "veg-vendor",
        }
      )
    );
    expect(cRes.status).toBe(201);
    const { consent, caseId } = (await cRes.json()) as {
      consent: { id: string; status: string };
      caseId: string;
    };

    // Build profile & submit referral
    const pRes = await postProfileBuild(
      reqWithHeaders(
        "http://localhost/api/profile/build",
        { authorization: `Bearer ${user1Token}` },
        { caseId, consentId: consent.id, personaRef: "veg-vendor" }
      )
    );
    expect(pRes.status).toBe(200);

    const rRes = await postReferrals(
      reqWithHeaders(
        "http://localhost/api/referrals",
        { authorization: `Bearer ${user1Token}` },
        { caseId, lenderRef: "GRAMIN-MFI-01" }
      )
    );
    expect(rRes.status).toBe(201);

    const userCases = await listCasesForUser("user-test-1");
    expect(userCases.some((c) => c.id === caseId)).toBe(true);

    // Cross-user consent withdrawal is blocked (403)
    const forbiddenWithdraw = await postConsentWithdraw(
      reqWithHeaders(
        "http://localhost/api/consent/withdraw",
        { authorization: `Bearer ${user2Token}` },
        { consentId: consent.id, caseId }
      )
    );
    expect(forbiddenWithdraw.status).toBe(403);

    // Owner withdrawal deletes profiles, closes case & referral, writes audit log
    const wRes = await postConsentWithdraw(
      reqWithHeaders(
        "http://localhost/api/consent/withdraw",
        { authorization: `Bearer ${user1Token}` },
        { consentId: consent.id, caseId, reason: "Testing atomic cascade" }
      )
    );
    expect(wRes.status).toBe(200);
    const wJson = (await wRes.json()) as {
      withdrawn: boolean;
      closedCaseIds: string[];
      deletedProfilesCount: number;
    };
    expect(wJson.withdrawn).toBe(true);
    expect(wJson.deletedProfilesCount).toBe(1);
    expect(wJson.closedCaseIds).toContain(caseId);

    const details = await getCaseWithDetails(caseId);
    expect(details?.summary.status).toBe("WITHDRAWN");
    expect(details?.summary.profile).toBeNull();
    expect(details?.consent?.status).toBe("WITHDRAWN");

    // Officer cannot decide on withdrawn case
    const offRes = await postOfficerDecision(
      reqWithHeaders(
        "http://localhost/api/officer/decision",
        { authorization: `Bearer ${officerToken}` },
        {
          caseId,
          decision: "APPROVED",
          reason: "Should fail because borrower withdrew consent",
        }
      )
    );
    expect(offRes.status).toBe(409);

    const auditQuery = await queryAuditEventsFromStore({
      caseId,
      action: "CONSENT_WITHDRAWN",
      page: 1,
      limit: 25,
    });
    expect(auditQuery.events).toHaveLength(1);
  });

  it("persists idempotency records, rate-limit buckets, and append-only audit logs", async () => {
    const key = "user-test-1:POST:/api/consent:test-idem-key-001";
    expect(await getIdempotencyRecord(key)).toBeNull();

    await saveIdempotencyRecord({
      key,
      route: "POST:/api/consent",
      responseHash: "hash-abc",
      statusCode: 201,
      responseBody: { caseId: "case-123", synthetic: true },
    });

    const replayed = await getIdempotencyRecord(key);
    expect(replayed).not.toBeNull();
    expect(replayed?.statusCode).toBe(201);
    expect(replayed?.responseBody.caseId).toBe("case-123");

    const bucket = "user:rate-limit-test-user";
    const r1 = await consumeRateLimitBucket(bucket, 2);
    const r2 = await consumeRateLimitBucket(bucket, 2);
    const r3 = await consumeRateLimitBucket(bucket, 2);
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.retryAfterSec).toBeGreaterThanOrEqual(1);

    const ev = await appendAuditEvent({
      actorType: "system",
      actorRef: "sys_***01",
      role: "admin",
      action: "CONSENT_GIVEN",
      caseId: null,
      modelTier: "none",
      confidence: null,
      outputSummary: "Repository smoke audit event",
      metadata: { source: "auth-and-store.test.ts" },
    });
    expect(ev.id).toBeTruthy();

    const queried = await queryAuditEventsFromStore({
      action: "CONSENT_GIVEN",
      page: 1,
      limit: 25,
    });
    expect(queried.events.some((item) => item.id === ev.id)).toBe(true);
  });

  it("maps Google & Auth error codes across English, Hindi, and Odia", () => {
    const codes = [
      "auth/unauthorized-domain",
      "auth/account-exists-with-different-credential",
      "auth/network-request-failed",
      "auth/operation-not-allowed",
      "auth/user-disabled",
      "auth/too-many-requests",
      "auth/popup-blocked",
      "auth/cancelled-popup-request",
      "auth/popup-closed-by-user",
    ] as const;

    for (const code of codes) {
      const en = formatFirebaseAuthError({ code }, "Fallback", "en");
      const hi = formatFirebaseAuthError({ code }, "Fallback", "hi");
      const or = formatFirebaseAuthError({ code }, "Fallback", "or");
      expect(en).not.toBe("Fallback");
      expect(en.length).toBeGreaterThan(10);
      expect(hi.length).toBeGreaterThan(10);
      expect(or.length).toBeGreaterThan(10);
      expect(hi).not.toBe(en);
      expect(or).not.toBe(en);
    }
  });

  it("creates Google profile idempotently from verified token, enforces role=user, and preserves onboarding data", async () => {
    const googleToken = createTestIdToken("google-user-101", "user", {
      email: "ananya.google@example.com",
      name: "Ananya Das",
      signInProvider: "google.com",
      emailVerified: true,
    });

    // Attempt privilege escalation & identity spoofing in POST body
    const firstPost = await postProfile(
      reqWithHeaders(
        "http://localhost/api/auth/profile",
        { authorization: `Bearer ${googleToken}` },
        {
          id: "spoofed-victim-id",
          uid: "spoofed-victim-id",
          email: "spoofed@evil.com",
          role: "admin",
          fullName: "Ananya Das",
          mobile: "",
          preferredLang: "or",
          userCategory: "gig_worker",
        }
      )
    );
    expect(firstPost.status).toBe(200);
    const firstJson = (await firstPost.json()) as {
      profile: {
        id: string;
        email: string | null;
        role: string;
        authProvider?: string;
        providers?: string[];
        preferredLang: string;
        mobile: string | null;
      };
    };
    expect(firstJson.profile.id).toBe("google-user-101");
    expect(firstJson.profile.email).toBe("ananya.google@example.com");
    expect(firstJson.profile.role).toBe("user");
    expect(firstJson.profile.authProvider).toBe("google");
    expect(firstJson.profile.providers).toContain("google.com");
    expect(firstJson.profile.preferredLang).toBe("or");
    expect(firstJson.profile.mobile).toBeNull();

    // Complete onboarding fields via PATCH /api/auth/profile
    const patchReq = new Request("http://localhost/api/auth/profile", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${googleToken}`,
      },
      body: JSON.stringify({
        mobile: "9876501234",
        preferredLang: "hi",
        userCategory: "vendor",
      }),
    });
    const patchRes = await patchProfile(patchReq);
    expect(patchRes.status).toBe(200);
    const patched = (await patchRes.json()) as {
      profile: { mobile: string | null; preferredLang: string; userCategory: string | null };
    };
    expect(patched.profile.mobile).toBe("9876501234");
    expect(patched.profile.preferredLang).toBe("hi");
    expect(patched.profile.userCategory).toBe("vendor");

    // Re-POST on repeat Google login must NOT reset mobile or overwrite user edits
    const secondPost = await postProfile(
      reqWithHeaders(
        "http://localhost/api/auth/profile",
        { authorization: `Bearer ${googleToken}` },
        {
          fullName: "Overwritten Name",
          mobile: "",
          preferredLang: "en",
          userCategory: "other",
        }
      )
    );
    expect(secondPost.status).toBe(200);
    const secondJson = (await secondPost.json()) as {
      profile: {
        fullName: string | null;
        mobile: string | null;
        preferredLang: string;
        userCategory: string | null;
      };
    };
    expect(secondJson.profile.fullName).toBe("Ananya Das");
    expect(secondJson.profile.mobile).toBe("9876501234");
    expect(secondJson.profile.preferredLang).toBe("hi");
    expect(secondJson.profile.userCategory).toBe("vendor");

    // Admin overview reflects authProvider="google"
    const adminToken = getSeededBearerToken("admin-test-1");
    const adminRes = await getAdminOverview(
      reqWithHeaders("http://localhost/api/admin/overview", {
        authorization: `Bearer ${adminToken}`,
      })
    );
    expect(adminRes.status).toBe(200);
    const adminJson = (await adminRes.json()) as {
      users: Array<{ id: string; authProvider?: string }>;
    };
    const googleRow = adminJson.users.find((u) => u.id === "google-user-101");
    expect(googleRow?.authProvider).toBe("google");
  });

  it("blocks Google borrower account from officer portal role resolution and backend staff APIs", async () => {
    const fakeBorrowerUser = {
      uid: "google-borrower-99",
      email: "borrower.google@example.com",
      emailVerified: true,
      getIdTokenResult: async () => ({ claims: { role: "user" } }),
    } as unknown as Parameters<typeof resolveOfficerSession>[0];

    const session = await resolveOfficerSession(fakeBorrowerUser, true);
    expect(session).toBeNull();

    const googleToken = createTestIdToken("google-borrower-99", "user", {
      email: "borrower.google@example.com",
      signInProvider: "google.com",
    });
    await expect(
      requireAuth(
        reqWithHeaders("http://localhost/api/officer/queue", {
          authorization: `Bearer ${googleToken}`,
        }),
        ["officer", "admin"]
      )
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
  });

  it("enforces strict production/Vercel emulator guards on client and server and fails fast in /api/health", async () => {
    // 1. Client guard: honored ONLY on localhost/127.0.0.1 in non-production with flag==="true"
    expect(
      shouldUseClientEmulators({
        flag: "true",
        nodeEnv: "development",
        hostname: "localhost",
      })
    ).toBe(true);
    expect(
      shouldUseClientEmulators({
        flag: "true",
        nodeEnv: "development",
        hostname: "127.0.0.1",
      })
    ).toBe(true);
    expect(
      shouldUseClientEmulators({
        flag: "true",
        nodeEnv: "development",
        hostname: "ai-for-bharat-two.vercel.app",
      })
    ).toBe(false);
    expect(
      shouldUseClientEmulators({
        flag: "true",
        nodeEnv: "production",
        hostname: "localhost",
      })
    ).toBe(false);
    expect(
      shouldUseClientEmulators({
        flag: "false",
        nodeEnv: "development",
        hostname: "localhost",
      })
    ).toBe(false);

    // 2. Server guard: honors emulator only when VERCEL is unset & NODE_ENV!=="production"
    vi.stubEnv("NODE_ENV", "development");
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    process.env.USE_FIREBASE_EMULATOR = "true";
    expect(isEmulatorMode()).toBe(true);

    // When VERCEL=1 is set, emulator mode is impossible and host env vars are stripped
    process.env.VERCEL = "1";
    process.env.VERCEL_ENV = "production";
    process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
    process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
    expect(isEmulatorMode()).toBe(false);
    getFirebaseAdminApp();
    expect(process.env.FIREBASE_AUTH_EMULATOR_HOST).toBeUndefined();
    expect(process.env.FIRESTORE_EMULATOR_HOST).toBeUndefined();

    // Even without VERCEL, NODE_ENV==="production" blocks emulator mode
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    vi.stubEnv("NODE_ENV", "production");
    expect(isEmulatorMode()).toBe(false);
    vi.unstubAllEnvs();

    // 3. /api/health reports missing var names (never values) and emulator:false on Vercel
    process.env.VERCEL = "1";
    process.env.VERCEL_ENV = "production";
    process.env.VERCEL_GIT_COMMIT_SHA = "abc1234deadbeef";
    delete process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
    delete process.env.NEXT_PUBLIC_FIREBASE_APP_ID;
    expect(getMissingProductionEnvVars()).toEqual(
      expect.arrayContaining([
        "NEXT_PUBLIC_FIREBASE_API_KEY",
        "NEXT_PUBLIC_FIREBASE_APP_ID",
      ])
    );

    const missingHealthRes = await getHealth();
    const missingJson = (await missingHealthRes.json()) as {
      ok: boolean;
      env: string;
      emulator: boolean;
      missingEnv: string[];
      commit: string | null;
      db: { ok: boolean };
      auth: { ok: boolean };
    };
    expect(missingJson.ok).toBe(false);
    expect(missingJson.env).toBe("production");
    expect(missingJson.emulator).toBe(false);
    expect(missingJson.commit).toBe("abc1234deadbeef");
    expect(missingJson.missingEnv).toContain("NEXT_PUBLIC_FIREBASE_API_KEY");
    expect(missingJson.missingEnv).toContain("NEXT_PUBLIC_FIREBASE_APP_ID");
    expect(missingJson.db.ok).toBe(false);
    expect(missingJson.auth.ok).toBe(false);

    // 4. /api/health passes when all Vercel production keys are present
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY = "test-api-key";
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = "ai-for-bharat-8dee3.firebaseapp.com";
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = "ai-for-bharat-8dee3";
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID = "1:641959013915:web:test";
    const okHealthRes = await getHealth();
    const okJson = (await okHealthRes.json()) as {
      ok: boolean;
      env: string;
      emulator: boolean;
      authDomain: string | null;
      projectId: string;
      missingEnv: string[];
      db: { ok: boolean };
      auth: { ok: boolean };
    };
    expect(okJson.ok).toBe(true);
    expect(okJson.env).toBe("production");
    expect(okJson.emulator).toBe(false);
    expect(okJson.authDomain).toBe("ai-for-bharat-8dee3.firebaseapp.com");
    expect(okJson.projectId).toBe("ai-for-bharat-8dee3");
    expect(okJson.missingEnv).toEqual([]);
    expect(okJson.db.ok).toBe(true);
    expect(okJson.auth.ok).toBe(true);
  });

  it("prebuild guard warns & strips leaked emulator vars on Vercel but fails when required Firebase Web keys are missing", () => {
    const silentLogger = {
      log: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };

    // 1. Leaked emulator vars on VERCEL=1 with valid web keys -> warns, strips, passes!
    const envWithLeaks: Record<string, string | undefined> = {
      VERCEL: "1",
      USE_FIREBASE_EMULATOR: "true",
      NEXT_PUBLIC_USE_FIREBASE_EMULATOR: "true",
      FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
      FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
      NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
      NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
      NEXT_PUBLIC_FIREBASE_API_KEY: "test-api-key",
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "ai-for-bharat-8dee3.firebaseapp.com",
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: "ai-for-bharat-8dee3",
      NEXT_PUBLIC_FIREBASE_APP_ID: "1:641959013915:web:test",
    };
    const warnPass = checkAndSanitizeProdEnv(envWithLeaks, silentLogger);
    expect(warnPass.ok).toBe(true);
    expect(warnPass.strippedVars).toEqual([
      "USE_FIREBASE_EMULATOR",
      "NEXT_PUBLIC_USE_FIREBASE_EMULATOR",
      "FIREBASE_AUTH_EMULATOR_HOST",
      "FIRESTORE_EMULATOR_HOST",
      "NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST",
      "NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST",
    ]);
    expect(envWithLeaks.NEXT_PUBLIC_USE_FIREBASE_EMULATOR).toBeUndefined();
    expect(envWithLeaks.USE_FIREBASE_EMULATOR).toBeUndefined();
    expect(silentLogger.warn).toHaveBeenCalled();

    // 2. Missing NEXT_PUBLIC_FIREBASE_API_KEY on VERCEL=1 -> fails!
    const envMissingKey: Record<string, string | undefined> = {
      VERCEL: "1",
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "ai-for-bharat-8dee3.firebaseapp.com",
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: "ai-for-bharat-8dee3",
      NEXT_PUBLIC_FIREBASE_APP_ID: "1:641959013915:web:test",
    };
    const failRes = checkAndSanitizeProdEnv(envMissingKey, silentLogger);
    expect(failRes.ok).toBe(false);
    expect(failRes.errors.join("\n")).toContain("NEXT_PUBLIC_FIREBASE_API_KEY");
  });

  it("enforces staff email_verified, role claim, admin 12h auth_time freshness, rate limiting, and strong passwords", async () => {
    // 1. Unverified staff email is rejected with 403 STAFF_EMAIL_UNVERIFIED
    const unverifiedOfficerToken = createTestIdToken("officer-test-1", "officer", {
      email: TEST_OFFICER_EMAIL,
      emailVerified: false,
    });
    await expect(
      requireAuth(
        reqWithHeaders("http://localhost/api/officer/queue", {
          authorization: `Bearer ${unverifiedOfficerToken}`,
        }),
        ["officer", "admin"]
      )
    ).rejects.toMatchObject({ status: 403, code: "STAFF_EMAIL_UNVERIFIED" });

    // 2. Token lacking explicit role claim is rejected on staff endpoints even if DB has role
    const noClaimStaffToken = createTestIdToken("officer-test-1", undefined, {
      email: TEST_OFFICER_EMAIL,
      emailVerified: true,
      includeRoleClaim: false,
    });
    await expect(
      requireAuth(
        reqWithHeaders("http://localhost/api/officer/queue", {
          authorization: `Bearer ${noClaimStaffToken}`,
        }),
        ["officer", "admin"]
      )
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });

    // 3. Stale admin auth_time (> 12 hours) fails PATCH /api/admin/overview with 401 REAUTH_REQUIRED
    const staleSeconds = Math.floor(Date.now() / 1000) - 13 * 3600;
    const staleAdminToken = createTestIdToken("admin-test-1", "admin", {
      email: TEST_ADMIN_EMAIL,
      emailVerified: true,
      authTime: staleSeconds,
    });
    const stalePatch = await patchAdminOverview(
      reqWithHeaders(
        "http://localhost/api/admin/overview",
        {
          method: "PATCH",
          authorization: `Bearer ${staleAdminToken}`,
        },
        { userId: "user-test-1", status: "SUSPENDED" }
      )
    );
    expect(stalePatch.status).toBe(401);

    // 4. Fresh admin token succeeds on PATCH /api/admin/overview
    const freshAdminToken = getSeededBearerToken("admin-test-1");
    const freshPatch = await patchAdminOverview(
      reqWithHeaders(
        "http://localhost/api/admin/overview",
        {
          method: "PATCH",
          authorization: `Bearer ${freshAdminToken}`,
        },
        { userId: "user-test-1", status: "SUSPENDED" }
      )
    );
    expect(freshPatch.status).toBe(200);

    // 5. POST /api/auth/staff-event writes masked STAFF_LOGIN audit log entry
    const officerToken = getSeededBearerToken("officer-test-1");
    const eventRes = await postStaffEvent(
      reqWithHeaders(
        "http://localhost/api/auth/staff-event",
        {
          method: "POST",
          authorization: `Bearer ${officerToken}`,
        },
        { event: "login" }
      )
    );
    expect(eventRes.status).toBe(200);
    const staffAudits = await queryAuditEventsFromStore({
      action: "STAFF_LOGIN",
      page: 1,
      limit: 10,
    });
    expect(staffAudits.events.length).toBeGreaterThanOrEqual(1);
    expect(staffAudits.events[0]?.actorRef).not.toContain(TEST_USER_EMAIL);

    // 6. Password generator produces 24-char strong non-ambiguous shell-safe passwords
    for (let i = 0; i < 10; i++) {
      const pw = generateStrongPassword(24);
      expect(pw).toHaveLength(24);
      expect(/[A-Z]/.test(pw)).toBe(true);
      expect(/[a-z]/.test(pw)).toBe(true);
      expect(/[2-9]/.test(pw)).toBe(true);
      expect(/[!@#%^*\-_=+:,.?~]/.test(pw)).toBe(true);
      expect(/[O0l1I"'`$\&|;<>\s]/.test(pw)).toBe(false);
    }
  });
});
