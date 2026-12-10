// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { afterAll, afterEach, beforeAll, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  type Firestore,
} from "firebase/firestore";

const PROJECT_ID = "ai-for-bharat-8dee3";
const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST?.trim();

function parseEmulatorEndpoint(raw: string | undefined): {
  host: string;
  port: number;
} {
  if (!raw) {
    return { host: "127.0.0.1", port: 8080 };
  }
  const normalized = raw.replace(/^https?:\/\//, "");
  const [rawHost, rawPort] = normalized.split(":");
  const host = rawHost && rawHost.length > 0 ? rawHost : "127.0.0.1";
  const parsedPort = rawPort ? Number.parseInt(rawPort, 10) : 8080;
  return {
    host,
    port: Number.isFinite(parsedPort) ? parsedPort : 8080,
  };
}

function dbFor(context: RulesTestContext): Firestore {
  return context.firestore() as unknown as Firestore;
}

const describeRules = EMULATOR_HOST ? describe : describe.skip;

describeRules("Firestore security rules", () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    const { host, port } = parseEmulatorEndpoint(EMULATOR_HOST);
    const rules = fs.readFileSync(
      path.resolve(process.cwd(), "firestore.rules"),
      "utf8"
    );
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        host,
        port,
        rules,
      },
    });
  });

  afterEach(async () => {
    await testEnv.clearFirestore();
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  async function seedDoc(
    collectionName: string,
    docId: string,
    data: Record<string, unknown>
  ): Promise<void> {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(dbFor(context), collectionName, docId), data);
    });
  }

  describe("deny-by-default and unauthenticated access", () => {
    it("denies unauthenticated reads and writes across all collections", async () => {
      await seedDoc("users", "user-1", { id: "user-1", role: "user" });
      await seedDoc("helpers", "CSC-OD-104", { id: "CSC-OD-104", active: true });
      await seedDoc("cases", "case-1", { id: "case-1", userId: "user-1" });

      const unauthDb = dbFor(testEnv.unauthenticatedContext());

      await assertFails(getDoc(doc(unauthDb, "users", "user-1")));
      await assertFails(getDoc(doc(unauthDb, "helpers", "CSC-OD-104")));
      await assertFails(getDoc(doc(unauthDb, "cases", "case-1")));
      await assertFails(
        setDoc(doc(unauthDb, "users", "user-1"), { id: "user-1", role: "user" })
      );
      await assertFails(
        setDoc(doc(unauthDb, "unknown_collection", "doc-1"), { ok: true })
      );
      await assertFails(getDoc(doc(unauthDb, "unknown_collection", "doc-1")));
    });

    it("denies authenticated reads and writes on unknown collections", async () => {
      await seedDoc("unknown_collection", "doc-1", { userId: "user-1" });
      const adminDb = dbFor(
        testEnv.authenticatedContext("admin-1", { role: "admin" })
      );

      await assertFails(getDoc(doc(adminDb, "unknown_collection", "doc-1")));
      await assertFails(
        setDoc(doc(adminDb, "unknown_collection", "doc-2"), { ok: true })
      );
    });
  });

  describe("users/{uid}", () => {
    it("allows owner and admin reads, and denies other users and officers", async () => {
      await seedDoc("users", "user-1", {
        id: "user-1",
        role: "user",
        preferredLang: "en",
      });

      const ownerDb = dbFor(testEnv.authenticatedContext("user-1", { role: "user" }));
      const otherDb = dbFor(testEnv.authenticatedContext("user-2", { role: "user" }));
      const officerDb = dbFor(
        testEnv.authenticatedContext("officer-1", { role: "officer" })
      );
      const adminDb = dbFor(
        testEnv.authenticatedContext("admin-1", { role: "admin" })
      );

      await assertSucceeds(getDoc(doc(ownerDb, "users", "user-1")));
      await assertSucceeds(getDoc(doc(adminDb, "users", "user-1")));
      await assertFails(getDoc(doc(otherDb, "users", "user-1")));
      await assertFails(getDoc(doc(officerDb, "users", "user-1")));
    });

    it("allows self-create only with role='user' and id=uid, blocking self-escalation", async () => {
      const userDb = dbFor(testEnv.authenticatedContext("user-1"));

      await assertFails(
        setDoc(doc(userDb, "users", "user-1"), {
          id: "user-1",
          role: "admin",
          preferredLang: "en",
        })
      );
      await assertFails(
        setDoc(doc(userDb, "users", "user-1"), {
          id: "user-1",
          role: "officer",
          preferredLang: "en",
        })
      );
      await assertFails(
        setDoc(doc(userDb, "users", "user-1"), {
          id: "user-2",
          role: "user",
          preferredLang: "en",
        })
      );
      await assertFails(
        setDoc(doc(userDb, "users", "user-2"), {
          id: "user-2",
          role: "user",
          preferredLang: "en",
        })
      );
      await assertSucceeds(
        setDoc(doc(userDb, "users", "user-1"), {
          id: "user-1",
          role: "user",
          preferredLang: "en",
        })
      );
    });

    it("allows self-update without changing role or id, and denies deletes", async () => {
      await seedDoc("users", "user-1", {
        id: "user-1",
        role: "user",
        preferredLang: "en",
      });

      const userDb = dbFor(testEnv.authenticatedContext("user-1", { role: "user" }));
      const adminDb = dbFor(
        testEnv.authenticatedContext("admin-1", { role: "admin" })
      );

      await assertSucceeds(
        updateDoc(doc(userDb, "users", "user-1"), {
          preferredLang: "hi",
          role: "user",
          id: "user-1",
        })
      );
      await assertFails(
        updateDoc(doc(userDb, "users", "user-1"), {
          role: "admin",
        })
      );
      await assertFails(
        updateDoc(doc(userDb, "users", "user-1"), {
          id: "other-uid",
        })
      );
      await assertFails(deleteDoc(doc(userDb, "users", "user-1")));
      await assertFails(deleteDoc(doc(adminDb, "users", "user-1")));
    });
  });

  describe("helpers/{helperId}", () => {
    it("allows authenticated reads and denies all client writes", async () => {
      await seedDoc("helpers", "CSC-OD-104", {
        id: "CSC-OD-104",
        displayLabel: "CSC Odisha 104",
        active: true,
      });

      const userDb = dbFor(testEnv.authenticatedContext("user-1"));
      const adminDb = dbFor(
        testEnv.authenticatedContext("admin-1", { role: "admin" })
      );

      await assertSucceeds(getDoc(doc(userDb, "helpers", "CSC-OD-104")));
      await assertFails(
        setDoc(doc(adminDb, "helpers", "CSC-OD-999"), {
          id: "CSC-OD-999",
          active: true,
        })
      );
      await assertFails(
        updateDoc(doc(adminDb, "helpers", "CSC-OD-104"), { active: false })
      );
      await assertFails(deleteDoc(doc(adminDb, "helpers", "CSC-OD-104")));
    });
  });

  describe("owner-scoped and officer/admin collections (consents, profiles, cases, referrals)", () => {
    const collections = ["consents", "profiles", "cases", "referrals"] as const;

    it("enforces owner/officer/admin read rules and denies all client mutations", async () => {
      for (const col of collections) {
        await seedDoc(col, "doc-1", {
          id: "doc-1",
          userId: "user-1",
          status: "ACTIVE",
        });
      }

      const ownerDb = dbFor(testEnv.authenticatedContext("user-1", { role: "user" }));
      const otherDb = dbFor(testEnv.authenticatedContext("user-2", { role: "user" }));
      const officerDb = dbFor(
        testEnv.authenticatedContext("officer-1", { role: "officer" })
      );
      const adminDb = dbFor(
        testEnv.authenticatedContext("admin-1", { role: "admin" })
      );

      for (const col of collections) {
        await assertSucceeds(getDoc(doc(ownerDb, col, "doc-1")));
        await assertSucceeds(getDoc(doc(officerDb, col, "doc-1")));
        await assertSucceeds(getDoc(doc(adminDb, col, "doc-1")));
        await assertFails(getDoc(doc(otherDb, col, "doc-1")));

        await assertFails(
          setDoc(doc(ownerDb, col, "doc-new"), { id: "doc-new", userId: "user-1" })
        );
        await assertFails(
          updateDoc(doc(ownerDb, col, "doc-1"), { status: "WITHDRAWN" })
        );
        await assertFails(deleteDoc(doc(ownerDb, col, "doc-1")));

        await assertFails(
          setDoc(doc(officerDb, col, "doc-officer"), {
            id: "doc-officer",
            userId: "user-1",
          })
        );
        await assertFails(
          updateDoc(doc(officerDb, col, "doc-1"), { status: "APPROVED" })
        );
        await assertFails(deleteDoc(doc(adminDb, col, "doc-1")));
      }
    });
  });

  describe("officer_actions/{actionId}", () => {
    it("allows officer/admin reads, denies normal user reads, and denies all writes", async () => {
      await seedDoc("officer_actions", "act-1", {
        id: "act-1",
        caseId: "case-1",
        officerId: "officer-1",
        decision: "APPROVED",
      });

      const userDb = dbFor(testEnv.authenticatedContext("user-1", { role: "user" }));
      const officerDb = dbFor(
        testEnv.authenticatedContext("officer-1", { role: "officer" })
      );
      const adminDb = dbFor(
        testEnv.authenticatedContext("admin-1", { role: "admin" })
      );

      await assertFails(getDoc(doc(userDb, "officer_actions", "act-1")));
      await assertSucceeds(getDoc(doc(officerDb, "officer_actions", "act-1")));
      await assertSucceeds(getDoc(doc(adminDb, "officer_actions", "act-1")));

      await assertFails(
        setDoc(doc(officerDb, "officer_actions", "act-2"), {
          id: "act-2",
          decision: "REJECTED",
        })
      );
      await assertFails(
        updateDoc(doc(adminDb, "officer_actions", "act-1"), {
          decision: "REJECTED",
        })
      );
      await assertFails(deleteDoc(doc(adminDb, "officer_actions", "act-1")));
    });
  });

  describe("audit_log/{eventId}", () => {
    it("allows admin reads only, and denies all client create/update/delete", async () => {
      await seedDoc("audit_log", "evt-1", {
        id: "evt-1",
        action: "CASE_CREATED",
        role: "user",
      });

      const userDb = dbFor(testEnv.authenticatedContext("user-1", { role: "user" }));
      const officerDb = dbFor(
        testEnv.authenticatedContext("officer-1", { role: "officer" })
      );
      const adminDb = dbFor(
        testEnv.authenticatedContext("admin-1", { role: "admin" })
      );

      await assertFails(getDoc(doc(userDb, "audit_log", "evt-1")));
      await assertFails(getDoc(doc(officerDb, "audit_log", "evt-1")));
      await assertSucceeds(getDoc(doc(adminDb, "audit_log", "evt-1")));

      await assertFails(
        setDoc(doc(adminDb, "audit_log", "evt-2"), {
          id: "evt-2",
          action: "TAMPERED",
        })
      );
      await assertFails(
        updateDoc(doc(adminDb, "audit_log", "evt-1"), { action: "TAMPERED" })
      );
      await assertFails(deleteDoc(doc(adminDb, "audit_log", "evt-1")));
    });
  });

  describe("idempotency_keys and rate_limits", () => {
    it("denies all client reads and writes even for admin", async () => {
      await seedDoc("idempotency_keys", "key-hash-1", {
        key: "user-1:/api/consent:abc",
        statusCode: 201,
      });
      await seedDoc("rate_limits", "user_user-1", {
        bucketKey: "user:user-1",
        count: 1,
      });

      const userDb = dbFor(testEnv.authenticatedContext("user-1", { role: "user" }));
      const adminDb = dbFor(
        testEnv.authenticatedContext("admin-1", { role: "admin" })
      );

      for (const db of [userDb, adminDb]) {
        await assertFails(getDoc(doc(db, "idempotency_keys", "key-hash-1")));
        await assertFails(
          setDoc(doc(db, "idempotency_keys", "key-hash-2"), { statusCode: 200 })
        );
        await assertFails(
          updateDoc(doc(db, "idempotency_keys", "key-hash-1"), { statusCode: 500 })
        );
        await assertFails(deleteDoc(doc(db, "idempotency_keys", "key-hash-1")));

        await assertFails(getDoc(doc(db, "rate_limits", "user_user-1")));
        await assertFails(
          setDoc(doc(db, "rate_limits", "user_user-2"), { count: 0 })
        );
        await assertFails(
          updateDoc(doc(db, "rate_limits", "user_user-1"), { count: 0 })
        );
        await assertFails(deleteDoc(doc(db, "rate_limits", "user_user-1")));
      }
    });
  });
});
