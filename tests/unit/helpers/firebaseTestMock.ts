import { randomUUID } from "node:crypto";
import type { Role } from "@/lib/contracts";
import {
  createTestSeedDataset,
  TEST_ADMIN_EMAIL,
  TEST_OFFICER_2_EMAIL,
  TEST_OFFICER_EMAIL,
  TEST_USER_2_EMAIL,
  TEST_USER_3_EMAIL,
  TEST_USER_EMAIL,
  TEST_USERS_BY_ID,
} from "../../fixtures/emulator-seed";

export interface MockUserRecord {
  uid: string;
  email: string | null;
  displayName: string | null;
  customClaims: Record<string, unknown>;
}

interface TokenPayload {
  uid: string;
  role?: Role;
  email?: string | null;
  name?: string | null;
  signInProvider?: string;
  emailVerified?: boolean;
  includeRoleClaim?: boolean;
  authTime?: number;
  errorCode?: string;
}

type FieldSentinel =
  | { __fv: "serverTimestamp" }
  | { __fv: "increment"; delta: number }
  | { __fv: "arrayUnion"; elements: unknown[] }
  | { __fv: "arrayRemove"; elements: unknown[] }
  | { __fv: "delete" };

export class MockTimestamp {
  public readonly seconds: number;
  public readonly nanoseconds: number;

  constructor(seconds: number, nanoseconds: number) {
    this.seconds = seconds;
    this.nanoseconds = nanoseconds;
  }

  toDate(): Date {
    return new Date(this.seconds * 1000 + Math.floor(this.nanoseconds / 1_000_000));
  }

  toMillis(): number {
    return this.seconds * 1000 + Math.floor(this.nanoseconds / 1_000_000);
  }

  isEqual(other: MockTimestamp): boolean {
    return this.seconds === other.seconds && this.nanoseconds === other.nanoseconds;
  }

  static now(): MockTimestamp {
    return MockTimestamp.fromMillis(Date.now());
  }

  static fromDate(date: Date): MockTimestamp {
    return MockTimestamp.fromMillis(date.getTime());
  }

  static fromMillis(ms: number): MockTimestamp {
    const seconds = Math.floor(ms / 1000);
    const nanoseconds = (ms - seconds * 1000) * 1_000_000;
    return new MockTimestamp(seconds, nanoseconds);
  }
}

function isFieldSentinel(value: unknown): value is FieldSentinel {
  return (
    typeof value === "object" &&
    value !== null &&
    "__fv" in value &&
    typeof (value as { __fv: unknown }).__fv === "string"
  );
}

function cloneValue(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (value instanceof MockTimestamp) {
    return new MockTimestamp(value.seconds, value.nanoseconds);
  }
  if (value instanceof Date) {
    return MockTimestamp.fromDate(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneValue(item));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = cloneValue(v);
      }
    }
    return out;
  }
  return value;
}

function resolveFieldSentinels(
  incoming: Record<string, unknown>,
  existing: Record<string, unknown> | undefined
): Record<string, unknown> {
  const base: Record<string, unknown> = existing
    ? (cloneValue(existing) as Record<string, unknown>)
    : {};

  for (const [rawKey, rawVal] of Object.entries(incoming)) {
    if (rawVal === undefined) continue;
    const parts = rawKey.split(".");
    let target: Record<string, unknown> = base;
    for (let i = 0; i < parts.length - 1; i += 1) {
      const part = parts[i]!;
      const next = target[part];
      if (typeof next !== "object" || next === null || Array.isArray(next)) {
        target[part] = {};
      }
      target = target[part] as Record<string, unknown>;
    }
    const leaf = parts[parts.length - 1]!;
    const currentVal = target[leaf];

    if (isFieldSentinel(rawVal)) {
      switch (rawVal.__fv) {
        case "serverTimestamp":
          target[leaf] = MockTimestamp.now();
          break;
        case "increment":
          target[leaf] = (typeof currentVal === "number" ? currentVal : 0) + rawVal.delta;
          break;
        case "arrayUnion": {
          const prev = Array.isArray(currentVal) ? [...currentVal] : [];
          for (const el of rawVal.elements) {
            if (!prev.some((p) => JSON.stringify(p) === JSON.stringify(el))) {
              prev.push(cloneValue(el));
            }
          }
          target[leaf] = prev;
          break;
        }
        case "arrayRemove": {
          const prev = Array.isArray(currentVal) ? [...currentVal] : [];
          target[leaf] = prev.filter(
            (p) => !rawVal.elements.some((el) => JSON.stringify(p) === JSON.stringify(el))
          );
          break;
        }
        case "delete":
          delete target[leaf];
          break;
      }
    } else if (
      typeof rawVal === "object" &&
      rawVal !== null &&
      !(rawVal instanceof MockTimestamp) &&
      !(rawVal instanceof Date) &&
      !Array.isArray(rawVal)
    ) {
      target[leaf] = resolveFieldSentinels(
        rawVal as Record<string, unknown>,
        typeof currentVal === "object" && currentVal !== null && !Array.isArray(currentVal)
          ? (currentVal as Record<string, unknown>)
          : undefined
      );
    } else {
      target[leaf] = cloneValue(rawVal);
    }
  }

  return base;
}

function getNestedField(doc: Record<string, unknown>, id: string, fieldPath: string): unknown {
  if (fieldPath === "__name__") return id;
  const parts = fieldPath.split(".");
  let cur: unknown = doc;
  for (const part of parts) {
    if (cur === null || cur === undefined || typeof cur !== "object") {
      return undefined;
    }
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

function toComparable(val: unknown): number | string | boolean | null {
  if (val === null || val === undefined) return null;
  if (val instanceof MockTimestamp) return val.toMillis();
  if (val instanceof Date) return val.getTime();
  if (typeof val === "number" || typeof val === "string" || typeof val === "boolean") {
    return val;
  }
  return JSON.stringify(val);
}

function valuesEqual(a: unknown, b: unknown): boolean {
  const ca = toComparable(a);
  const cb = toComparable(b);
  return ca === cb;
}

function compareValues(a: unknown, b: unknown): number {
  const ca = toComparable(a);
  const cb = toComparable(b);
  if (ca === cb) return 0;
  if (ca === null) return -1;
  if (cb === null) return 1;
  if (typeof ca === "number" && typeof cb === "number") return ca - cb;
  return String(ca).localeCompare(String(cb));
}

function matchesWhere(
  doc: Record<string, unknown>,
  id: string,
  fieldPath: string,
  op: string,
  value: unknown
): boolean {
  const actual = getNestedField(doc, id, fieldPath);
  switch (op) {
    case "==":
      return valuesEqual(actual, value);
    case "!=":
      return !valuesEqual(actual, value);
    case "<":
      return actual !== undefined && compareValues(actual, value) < 0;
    case "<=":
      return actual !== undefined && compareValues(actual, value) <= 0;
    case ">":
      return actual !== undefined && compareValues(actual, value) > 0;
    case ">=":
      return actual !== undefined && compareValues(actual, value) >= 0;
    case "in":
      return Array.isArray(value) && value.some((v) => valuesEqual(actual, v));
    case "not-in":
      return Array.isArray(value) && !value.some((v) => valuesEqual(actual, v));
    case "array-contains":
      return Array.isArray(actual) && actual.some((el) => valuesEqual(el, value));
    case "array-contains-any":
      return (
        Array.isArray(actual) &&
        Array.isArray(value) &&
        actual.some((el) => value.some((v) => valuesEqual(el, v)))
      );
    default:
      return false;
  }
}

interface MockState {
  collections: Map<string, Map<string, Record<string, unknown>>>;
  authUsers: Map<string, MockUserRecord>;
  tokens: Map<string, TokenPayload>;
}

const SEED_EMAIL_MAP: Record<string, string> = {
  "user-test-1": TEST_USER_EMAIL,
  "user-test-2": TEST_USER_2_EMAIL,
  "user-test-3": TEST_USER_3_EMAIL,
  "officer-test-1": TEST_OFFICER_EMAIL,
  "officer-test-2": TEST_OFFICER_2_EMAIL,
  "admin-test-1": TEST_ADMIN_EMAIL,
};

function getMockState(): MockState {
  const g = globalThis as unknown as { __creditsetuFirebaseTestState?: MockState };
  if (!g.__creditsetuFirebaseTestState) {
    g.__creditsetuFirebaseTestState = {
      collections: new Map(),
      authUsers: new Map(),
      tokens: new Map(),
    };
    seedMockState(g.__creditsetuFirebaseTestState);
  }
  return g.__creditsetuFirebaseTestState;
}

function getCollectionMap(
  state: MockState,
  collectionPath: string
): Map<string, Record<string, unknown>> {
  let map = state.collections.get(collectionPath);
  if (!map) {
    map = new Map();
    state.collections.set(collectionPath, map);
  }
  return map;
}

function toTs(iso: string | null | undefined): MockTimestamp | null {
  if (!iso) return null;
  return MockTimestamp.fromDate(new Date(iso));
}

function seedMockState(state: MockState): void {
  state.collections.clear();
  state.authUsers.clear();
  state.tokens.clear();

  const seed = createTestSeedDataset();
  const userCol = getCollectionMap(state, "users");
  for (const u of seed.users) {
    const email = SEED_EMAIL_MAP[u.id] ?? `${u.id}@example.test`;
    const now = MockTimestamp.now();
    userCol.set(u.id, {
      id: u.id,
      role: u.role,
      maskedRef: u.maskedRef,
      preferredLang: u.preferredLang,
      personaRef: u.personaRef,
      fullName: u.id,
      mobile: null,
      userCategory: null,
      email,
      createdAt: now,
      updatedAt: now,
    });
    state.authUsers.set(u.id, {
      uid: u.id,
      email,
      displayName: u.id,
      customClaims: { role: u.role },
    });
  }

  const helpersCol = getCollectionMap(state, "helpers");
  for (const h of seed.helpers) {
    helpersCol.set(h.id, {
      id: h.id,
      displayLabel: h.displayLabel,
      centreCode: h.centreCode,
      active: h.active,
      createdAt: MockTimestamp.now(),
    });
  }

  const consentsCol = getCollectionMap(state, "consents");
  for (const c of seed.consents) {
    consentsCol.set(c.id, {
      ...c,
      validFrom: toTs(c.validFrom),
      validTo: toTs(c.validTo),
      withdrawnAt: toTs(c.withdrawnAt),
      createdAt: toTs(c.createdAt),
    });
  }

  const profilesCol = getCollectionMap(state, "profiles");
  for (const p of seed.profiles) {
    profilesCol.set(p.id, {
      ...p,
      expiresAt: toTs(p.expiresAt),
      builtAt: toTs(p.builtAt),
    });
  }

  const userMaskedMap = new Map(seed.users.map((u) => [u.id, u.maskedRef]));
  const casesCol = getCollectionMap(state, "cases");
  const caseUserMap = new Map<string, string>();
  for (const c of seed.cases) {
    caseUserMap.set(c.id, c.userId);
    casesCol.set(c.id, {
      ...c,
      maskedUserRef: userMaskedMap.get(c.userId) ?? "usr_***00",
      slaDueAt: toTs(c.slaDueAt),
      createdAt: toTs(c.createdAt),
      updatedAt: toTs(c.updatedAt),
    });
  }

  const referralsCol = getCollectionMap(state, "referrals");
  for (const r of seed.referrals) {
    referralsCol.set(r.id, {
      ...r,
      userId: caseUserMap.get(r.caseId) ?? "user-test-1",
      decidedAt: toTs(r.decidedAt ?? null),
      createdAt: toTs(r.createdAt),
    });
  }

  const actionsCol = getCollectionMap(state, "officer_actions");
  for (const a of seed.officerActions) {
    actionsCol.set(a.id, {
      ...a,
      createdAt: toTs(a.createdAt),
    });
  }

  const auditCol = getCollectionMap(state, "audit_log");
  for (const ev of seed.auditLogs) {
    auditCol.set(ev.id, {
      ...ev,
      actorRefLower: ev.actorRef.toLowerCase(),
      ts: toTs(ev.ts),
    });
  }

  // Ensure empty collections exist for idempotency & rate limits
  getCollectionMap(state, "idempotency_keys");
  getCollectionMap(state, "rate_limits");
}

class MockDocumentSnapshot {
  public readonly id: string;
  public readonly ref: MockDocumentReference;
  private readonly rawData: Record<string, unknown> | undefined;

  constructor(
    ref: MockDocumentReference,
    data: Record<string, unknown> | undefined
  ) {
    this.id = ref.id;
    this.ref = ref;
    this.rawData = data ? (cloneValue(data) as Record<string, unknown>) : undefined;
  }

  get exists(): boolean {
    return this.rawData !== undefined;
  }

  data(): Record<string, unknown> | undefined {
    return this.rawData ? (cloneValue(this.rawData) as Record<string, unknown>) : undefined;
  }

  get(fieldPath: string): unknown {
    if (!this.rawData) return undefined;
    return getNestedField(this.rawData, this.id, fieldPath);
  }
}

class MockQuerySnapshot {
  public readonly docs: MockDocumentSnapshot[];

  constructor(docs: MockDocumentSnapshot[]) {
    this.docs = docs;
  }

  get empty(): boolean {
    return this.docs.length === 0;
  }

  get size(): number {
    return this.docs.length;
  }

  forEach(cb: (doc: MockDocumentSnapshot) => void): void {
    for (const d of this.docs) cb(d);
  }
}

class MockDocumentReference {
  public readonly id: string;
  public readonly path: string;
  public readonly parent: MockCollectionReference;
  private readonly collectionName: string;

  constructor(collectionName: string, id: string, parent: MockCollectionReference) {
    this.collectionName = collectionName;
    this.id = id;
    this.path = `${collectionName}/${id}`;
    this.parent = parent;
  }

  async get(): Promise<MockDocumentSnapshot> {
    const col = getCollectionMap(getMockState(), this.collectionName);
    return new MockDocumentSnapshot(this, col.get(this.id));
  }

  async set(
    data: Record<string, unknown>,
    options?: { merge?: boolean }
  ): Promise<void> {
    const col = getCollectionMap(getMockState(), this.collectionName);
    const existing = options?.merge ? col.get(this.id) : undefined;
    col.set(this.id, resolveFieldSentinels(data, existing));
  }

  async create(data: Record<string, unknown>): Promise<void> {
    const col = getCollectionMap(getMockState(), this.collectionName);
    if (col.has(this.id)) {
      const err = new Error(`ALREADY_EXISTS: ${this.path}`) as Error & { code: number };
      err.code = 6;
      throw err;
    }
    col.set(this.id, resolveFieldSentinels(data, undefined));
  }

  async update(data: Record<string, unknown>): Promise<void> {
    const col = getCollectionMap(getMockState(), this.collectionName);
    const existing = col.get(this.id);
    if (!existing) {
      const err = new Error(`NOT_FOUND: ${this.path}`) as Error & { code: number };
      err.code = 5;
      throw err;
    }
    col.set(this.id, resolveFieldSentinels(data, existing));
  }

  async delete(): Promise<void> {
    const col = getCollectionMap(getMockState(), this.collectionName);
    col.delete(this.id);
  }

  collection(subCollection: string): MockCollectionReference {
    return new MockCollectionReference(`${this.path}/${subCollection}`);
  }
}

interface WhereClause {
  field: string;
  op: string;
  value: unknown;
}

interface OrderClause {
  field: string;
  direction: "asc" | "desc";
}

class MockQuery {
  protected readonly collectionName: string;
  protected readonly wheres: WhereClause[];
  protected readonly orders: OrderClause[];
  protected readonly limitNum?: number;
  protected readonly offsetNum?: number;

  constructor(
    collectionName: string,
    wheres: WhereClause[] = [],
    orders: OrderClause[] = [],
    limitNum?: number,
    offsetNum?: number
  ) {
    this.collectionName = collectionName;
    this.wheres = wheres;
    this.orders = orders;
    this.limitNum = limitNum;
    this.offsetNum = offsetNum;
  }

  where(fieldPath: string, opStr: string, value: unknown): MockQuery {
    return new MockQuery(
      this.collectionName,
      [...this.wheres, { field: fieldPath, op: opStr, value }],
      this.orders,
      this.limitNum,
      this.offsetNum
    );
  }

  orderBy(fieldPath: string, directionStr: "asc" | "desc" = "asc"): MockQuery {
    return new MockQuery(
      this.collectionName,
      this.wheres,
      [...this.orders, { field: fieldPath, direction: directionStr }],
      this.limitNum,
      this.offsetNum
    );
  }

  limit(n: number): MockQuery {
    return new MockQuery(
      this.collectionName,
      this.wheres,
      this.orders,
      n,
      this.offsetNum
    );
  }

  offset(n: number): MockQuery {
    return new MockQuery(
      this.collectionName,
      this.wheres,
      this.orders,
      this.limitNum,
      n
    );
  }

  select(..._fields: string[]): MockQuery {
    return this;
  }

  count(): { get: () => Promise<{ data: () => { count: number } }> } {
    return {
      get: async () => {
        const snap = await this.get();
        return { data: () => ({ count: snap.size }) };
      },
    };
  }

  async get(): Promise<MockQuerySnapshot> {
    const col = getCollectionMap(getMockState(), this.collectionName);
    const parent = new MockCollectionReference(this.collectionName);
    let entries = Array.from(col.entries()).filter(([id, data]) =>
      this.wheres.every((w) => matchesWhere(data, id, w.field, w.op, w.value))
    );

    if (this.orders.length > 0) {
      entries = [...entries].sort(([idA, a], [idB, b]) => {
        for (const ord of this.orders) {
          const va = getNestedField(a, idA, ord.field);
          const vb = getNestedField(b, idB, ord.field);
          const cmp = compareValues(va, vb);
          if (cmp !== 0) {
            return ord.direction === "desc" ? -cmp : cmp;
          }
        }
        return 0;
      });
    }

    const start = this.offsetNum ?? 0;
    const end = this.limitNum !== undefined ? start + this.limitNum : undefined;
    const sliced = entries.slice(start, end);
    const docs = sliced.map(
      ([id, data]) => new MockDocumentSnapshot(new MockDocumentReference(this.collectionName, id, parent), data)
    );
    return new MockQuerySnapshot(docs);
  }
}

class MockCollectionReference extends MockQuery {
  public readonly id: string;
  public readonly path: string;

  constructor(collectionName: string) {
    super(collectionName);
    this.id = collectionName.split("/").pop() ?? collectionName;
    this.path = collectionName;
  }

  doc(docId?: string): MockDocumentReference {
    return new MockDocumentReference(
      this.collectionName,
      docId ?? randomUUID(),
      this
    );
  }

  async add(data: Record<string, unknown>): Promise<MockDocumentReference> {
    const ref = this.doc();
    await ref.set(data);
    return ref;
  }

  async listDocuments(): Promise<MockDocumentReference[]> {
    const col = getCollectionMap(getMockState(), this.collectionName);
    return Array.from(col.keys()).map((id) => this.doc(id));
  }
}

type PendingOp =
  | { kind: "set"; ref: MockDocumentReference; data: Record<string, unknown>; merge?: boolean }
  | { kind: "create"; ref: MockDocumentReference; data: Record<string, unknown> }
  | { kind: "update"; ref: MockDocumentReference; data: Record<string, unknown> }
  | { kind: "delete"; ref: MockDocumentReference };

class MockWriteBatch {
  private readonly ops: PendingOp[] = [];

  set(
    ref: MockDocumentReference,
    data: Record<string, unknown>,
    options?: { merge?: boolean }
  ): this {
    this.ops.push({ kind: "set", ref, data, merge: options?.merge });
    return this;
  }

  create(ref: MockDocumentReference, data: Record<string, unknown>): this {
    this.ops.push({ kind: "create", ref, data });
    return this;
  }

  update(ref: MockDocumentReference, data: Record<string, unknown>): this {
    this.ops.push({ kind: "update", ref, data });
    return this;
  }

  delete(ref: MockDocumentReference): this {
    this.ops.push({ kind: "delete", ref });
    return this;
  }

  async commit(): Promise<void> {
    for (const op of this.ops) {
      if (op.kind === "set") {
        await op.ref.set(op.data, op.merge ? { merge: true } : undefined);
      } else if (op.kind === "create") {
        await op.ref.create(op.data);
      } else if (op.kind === "update") {
        await op.ref.update(op.data);
      } else {
        await op.ref.delete();
      }
    }
  }
}

class MockTransaction {
  private readonly ops: PendingOp[] = [];

  async get(refOrQuery: MockDocumentReference): Promise<MockDocumentSnapshot>;
  async get(refOrQuery: MockQuery): Promise<MockQuerySnapshot>;
  async get(
    refOrQuery: MockDocumentReference | MockQuery
  ): Promise<MockDocumentSnapshot | MockQuerySnapshot> {
    return refOrQuery.get();
  }

  async getAll(...refs: MockDocumentReference[]): Promise<MockDocumentSnapshot[]> {
    return Promise.all(refs.map((ref) => ref.get()));
  }

  set(
    ref: MockDocumentReference,
    data: Record<string, unknown>,
    options?: { merge?: boolean }
  ): this {
    this.ops.push({ kind: "set", ref, data, merge: options?.merge });
    return this;
  }

  create(ref: MockDocumentReference, data: Record<string, unknown>): this {
    this.ops.push({ kind: "create", ref, data });
    return this;
  }

  update(ref: MockDocumentReference, data: Record<string, unknown>): this {
    this.ops.push({ kind: "update", ref, data });
    return this;
  }

  delete(ref: MockDocumentReference): this {
    this.ops.push({ kind: "delete", ref });
    return this;
  }

  async commit(): Promise<void> {
    for (const op of this.ops) {
      if (op.kind === "set") {
        await op.ref.set(op.data, op.merge ? { merge: true } : undefined);
      } else if (op.kind === "create") {
        await op.ref.create(op.data);
      } else if (op.kind === "update") {
        await op.ref.update(op.data);
      } else {
        await op.ref.delete();
      }
    }
  }
}

class MockFirestore {
  collection(path: string): MockCollectionReference {
    return new MockCollectionReference(path);
  }

  doc(path: string): MockDocumentReference {
    const parts = path.split("/").filter(Boolean);
    const id = parts.pop() ?? randomUUID();
    const colPath = parts.join("/");
    return new MockDocumentReference(colPath, id, new MockCollectionReference(colPath));
  }

  batch(): MockWriteBatch {
    return new MockWriteBatch();
  }

  async getAll(...refs: MockDocumentReference[]): Promise<MockDocumentSnapshot[]> {
    return Promise.all(refs.map((ref) => ref.get()));
  }

  async runTransaction<T>(fn: (tx: MockTransaction) => Promise<T>): Promise<T> {
    const tx = new MockTransaction();
    const result = await fn(tx);
    await tx.commit();
    return result;
  }

  async listCollections(): Promise<MockCollectionReference[]> {
    return Array.from(getMockState().collections.keys()).map(
      (name) => new MockCollectionReference(name)
    );
  }

  settings(_opts: Record<string, unknown>): void {
    // no-op
  }
}

export function isEmulatorMode(): boolean {
  return Boolean(
    process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST
  );
}

export function createFirebaseAdminAppMock(): Record<string, unknown> {
  const mockApp = {
    name: "[DEFAULT]",
    options: { projectId: process.env.FIREBASE_PROJECT_ID ?? "ai-for-bharat-8dee3" },
  };
  let initialized = false;
  return {
    getApps: () => (initialized ? [mockApp] : []),
    getApp: () => mockApp,
    initializeApp: () => {
      initialized = true;
      return mockApp;
    },
    cert: (creds: Record<string, unknown>) => ({ ...creds }),
    applicationDefault: () => ({}),
  };
}

export function createFirebaseAdminAuthMock(): Record<string, unknown> {
  const authApi = {
    async verifyIdToken(token: string) {
      const state = getMockState();
      const registered = state.tokens.get(token);

      let payload: TokenPayload | undefined = registered;
      if (!payload && token.startsWith("mock-id-token:")) {
        const [, uid, rawRole] = token.split(":");
        if (uid) {
          const user = state.authUsers.get(uid);
          const role =
            rawRole === "user" || rawRole === "officer" || rawRole === "admin"
              ? rawRole
              : (user?.customClaims.role as Role | undefined);
          payload = {
            uid,
            role,
            email: user?.email ?? `${uid}@example.test`,
            includeRoleClaim: rawRole !== "noclaim",
          };
        }
      }

      if (!payload || payload.errorCode) {
        const err = new Error(
          payload?.errorCode === "auth/id-token-expired"
            ? "Firebase ID token has expired"
            : "Invalid Firebase ID token"
        ) as Error & { code: string };
        err.code = payload?.errorCode ?? "auth/argument-error";
        throw err;
      }

      const nowSec = Math.floor(Date.now() / 1000);
      const decoded: Record<string, unknown> = {
        uid: payload.uid,
        sub: payload.uid,
        email: payload.email ?? `${payload.uid}@example.test`,
        ...(payload.name ? { name: payload.name } : {}),
        email_verified: payload.emailVerified ?? true,
        aud: "ai-for-bharat-8dee3",
        iss: "https://securetoken.google.com/ai-for-bharat-8dee3",
        iat: nowSec,
        exp: nowSec + 3600,
        auth_time: payload.authTime ?? nowSec,
        firebase: {
          identities: {},
          sign_in_provider: payload.signInProvider ?? "password",
        },
      };
      if (payload.includeRoleClaim !== false && payload.role) {
        decoded.role = payload.role;
      }
      return decoded;
    },

    async getUser(uid: string) {
      const user = getMockState().authUsers.get(uid);
      if (!user) {
        const err = new Error("User not found") as Error & { code: string };
        err.code = "auth/user-not-found";
        throw err;
      }
      return { ...user, customClaims: { ...user.customClaims } };
    },

    async getUserByEmail(email: string) {
      for (const user of getMockState().authUsers.values()) {
        if (user.email?.toLowerCase() === email.toLowerCase()) {
          return { ...user, customClaims: { ...user.customClaims } };
        }
      }
      const err = new Error("User not found") as Error & { code: string };
      err.code = "auth/user-not-found";
      throw err;
    },

    async createUser(props: {
      uid?: string;
      email?: string;
      displayName?: string;
    }) {
      const uid = props.uid ?? randomUUID();
      const rec: MockUserRecord = {
        uid,
        email: props.email ?? null,
        displayName: props.displayName ?? null,
        customClaims: {},
      };
      getMockState().authUsers.set(uid, rec);
      return rec;
    },

    async setCustomUserClaims(uid: string, claims: Record<string, unknown> | null) {
      const state = getMockState();
      const existing = state.authUsers.get(uid) ?? {
        uid,
        email: `${uid}@example.test`,
        displayName: uid,
        customClaims: {},
      };
      existing.customClaims = claims ? { ...claims } : {};
      state.authUsers.set(uid, existing);
    },

    async listUsers() {
      return { users: Array.from(getMockState().authUsers.values()) };
    },
  };

  return {
    getAuth: () => authApi,
  };
}

export function createFirebaseAdminFirestoreMock(): Record<string, unknown> {
  const db = new MockFirestore();
  return {
    getFirestore: () => db,
    initializeFirestore: () => db,
    Timestamp: MockTimestamp,
    FieldValue: {
      serverTimestamp: (): FieldSentinel => ({ __fv: "serverTimestamp" }),
      increment: (delta: number): FieldSentinel => ({ __fv: "increment", delta }),
      arrayUnion: (...elements: unknown[]): FieldSentinel => ({
        __fv: "arrayUnion",
        elements,
      }),
      arrayRemove: (...elements: unknown[]): FieldSentinel => ({
        __fv: "arrayRemove",
        elements,
      }),
      delete: (): FieldSentinel => ({ __fv: "delete" }),
    },
    FieldPath: {
      documentId: () => "__name__",
    },
  };
}

const emulatorTokenCache = new Map<string, string>();

async function mintEmulatorToken(uid: string, role?: Role): Promise<string> {
  const cacheKey = `${uid}:${role ?? "none"}`;
  const cached = emulatorTokenCache.get(cacheKey);
  if (cached) return cached;

  const { getApps, initializeApp } = await import("firebase-admin/app");
  const { getAuth } = await import("firebase-admin/auth");
  const projectId = process.env.FIREBASE_PROJECT_ID ?? "ai-for-bharat-8dee3";
  const app = getApps()[0] ?? initializeApp({ projectId });
  const auth = getAuth(app);

  const customToken = await auth.createCustomToken(
    uid,
    role ? { role } : undefined
  );
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9099";
  const res = await fetch(
    `http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=emulator-local-api-key`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: customToken, returnSecureToken: true }),
    }
  );
  if (!res.ok) {
    throw new Error(`Failed to mint emulator ID token: HTTP ${res.status}`);
  }
  const json = (await res.json()) as { idToken: string };
  emulatorTokenCache.set(cacheKey, json.idToken);
  return json.idToken;
}

async function resetAndSeedEmulatorFirestore(): Promise<void> {
  const projectId = process.env.FIREBASE_PROJECT_ID ?? "ai-for-bharat-8dee3";
  const fsHost = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
  await fetch(
    `http://${fsHost}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    { method: "DELETE" }
  );

  const { getApps, initializeApp } = await import("firebase-admin/app");
  const { getFirestore, Timestamp } = await import("firebase-admin/firestore");
  const app = getApps()[0] ?? initializeApp({ projectId });
  const db = getFirestore(app);
  const seed = createTestSeedDataset();
  const batch = db.batch();

  for (const u of seed.users) {
    batch.set(db.collection("users").doc(u.id), {
      ...u,
      email: SEED_EMAIL_MAP[u.id] ?? `${u.id}@example.test`,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
  }
  for (const h of seed.helpers) {
    batch.set(db.collection("helpers").doc(h.id), {
      ...h,
      createdAt: Timestamp.now(),
    });
  }
  for (const c of seed.consents) {
    batch.set(db.collection("consents").doc(c.id), {
      ...c,
      validFrom: Timestamp.fromDate(new Date(c.validFrom)),
      validTo: Timestamp.fromDate(new Date(c.validTo)),
      withdrawnAt: c.withdrawnAt ? Timestamp.fromDate(new Date(c.withdrawnAt)) : null,
      createdAt: Timestamp.fromDate(new Date(c.createdAt)),
    });
  }
  for (const p of seed.profiles) {
    batch.set(db.collection("profiles").doc(p.id), {
      ...p,
      expiresAt: Timestamp.fromDate(new Date(p.expiresAt)),
      builtAt: Timestamp.fromDate(new Date(p.builtAt)),
    });
  }
  const userMaskedMap = new Map(seed.users.map((u) => [u.id, u.maskedRef]));
  const caseUserMap = new Map<string, string>();
  for (const c of seed.cases) {
    caseUserMap.set(c.id, c.userId);
    batch.set(db.collection("cases").doc(c.id), {
      ...c,
      maskedUserRef: userMaskedMap.get(c.userId) ?? "usr_***00",
      slaDueAt: Timestamp.fromDate(new Date(c.slaDueAt)),
      createdAt: Timestamp.fromDate(new Date(c.createdAt)),
      updatedAt: Timestamp.fromDate(new Date(c.updatedAt)),
    });
  }
  for (const r of seed.referrals) {
    batch.set(db.collection("referrals").doc(r.id), {
      ...r,
      userId: caseUserMap.get(r.caseId) ?? "user-test-1",
      decidedAt: r.decidedAt ? Timestamp.fromDate(new Date(r.decidedAt)) : null,
      createdAt: Timestamp.fromDate(new Date(r.createdAt)),
    });
  }
  for (const a of seed.officerActions) {
    batch.set(db.collection("officer_actions").doc(a.id), {
      ...a,
      createdAt: Timestamp.fromDate(new Date(a.createdAt)),
    });
  }
  for (const ev of seed.auditLogs) {
    batch.set(db.collection("audit_log").doc(ev.id), {
      ...ev,
      actorRefLower: ev.actorRef.toLowerCase(),
      ts: Timestamp.fromDate(new Date(ev.ts)),
    });
  }
  await batch.commit();

  for (const u of seed.users) {
    await mintEmulatorToken(u.id, u.role);
  }
}

export function createTestIdToken(
  uid: string,
  role?: Role,
  options: {
    email?: string;
    name?: string;
    signInProvider?: string;
    emailVerified?: boolean;
    includeRoleClaim?: boolean;
    authTime?: number;
    errorCode?: string;
  } = {}
): string {
  if (isEmulatorMode() && !options.errorCode) {
    const cached = emulatorTokenCache.get(`${uid}:${role ?? "none"}`);
    if (cached) return cached;
  }

  const token = options.errorCode
    ? `mock-err-token:${uid}:${options.errorCode}`
    : `mock-id-token:${uid}:${options.includeRoleClaim === false ? "noclaim" : role ?? "auto"}:${randomUUID()}`;

  getMockState().tokens.set(token, {
    uid,
    role,
    email: options.email,
    name: options.name,
    signInProvider: options.signInProvider,
    emailVerified: options.emailVerified,
    includeRoleClaim: options.includeRoleClaim,
    authTime: options.authTime,
    errorCode: options.errorCode,
  });
  return token;
}

export function getSeededBearerToken(uid: keyof typeof TEST_USERS_BY_ID | string): string {
  const seedUser = TEST_USERS_BY_ID[uid];
  const role: Role = seedUser?.role ?? "user";
  return createTestIdToken(uid, role, {
    email: SEED_EMAIL_MAP[uid] ?? `${uid}@example.test`,
  });
}

export function setupFirebaseTestEnv(): void {
  delete process.env.DATABASE_URL;
  process.env.APP_ENV = "test";
  process.env.FIREBASE_PROJECT_ID =
    process.env.FIREBASE_PROJECT_ID ?? "ai-for-bharat-8dee3";

  if (!isEmulatorMode()) {
    process.env.FIREBASE_ADMIN_PROJECT_ID = "ai-for-bharat-8dee3";
    process.env.FIREBASE_ADMIN_CLIENT_EMAIL =
      "firebase-adminsdk-test@ai-for-bharat-8dee3.iam.gserviceaccount.com";
    process.env.FIREBASE_ADMIN_PRIVATE_KEY = "mock-private-key-for-vitest";
  }
}

export async function resetTestStore(): Promise<void> {
  if (isEmulatorMode()) {
    await resetAndSeedEmulatorFirestore();
    return;
  }

  seedMockState(getMockState());

  // Compatibility bridge while Track 2 is on a parallel branch before Phase 4 merge:
  const storeMod = (await import("@/lib/db/store")) as Record<string, unknown>;
  if (typeof storeMod.resetMemoryStore === "function") {
    (storeMod.resetMemoryStore as () => void)();
  }
}

export function getMockFirestoreDoc(collectionName: string, docId: string): Record<string, unknown> | undefined {
  return getCollectionMap(getMockState(), collectionName).get(docId);
}
