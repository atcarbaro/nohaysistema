import { z } from "zod";
import {
  auditDay,
  weekTerms,
  type BribeId,
  emptyProfile,
  orderIds,
  historicalResults,
  results,
  unlockIds,
  upgradeIds,
  type Profile,
} from "../content/week";
import { schedule } from "../domain/rules";
import { auditReasons } from "../application/audit";
import type { Game } from "../application/game";

const count = z.number().int().nonnegative();
const document = z.enum([
  "identity",
  "form",
  "receipt",
  "address",
  "affidavit",
  "vaccine",
]);
const field = z.enum([
  "name",
  "id",
  "validUntil",
  "edition",
  "destination",
  "fee",
  "operation",
  "issued",
  "registration",
  "signature",
  "medical",
  "ink",
  "animal",
  "paw",
]);
const decision = z.enum(["approve", "observe", "reject", "refer"]);
const procedure = z.enum(["license", "existence", "move", "pet"]);
const upgrade = z.enum(upgradeIds);
const result = z.enum(Object.keys(results) as Array<keyof typeof results>);
const historicalResult = z.enum(
  Object.keys(historicalResults) as Array<keyof typeof historicalResults>,
);
const ink = z.enum(["Azul", "Negra"]);
const legacy = z.object({
  seed: count,
  name: z.string(),
  result: historicalResult,
  score: count,
  build: z.array(upgrade),
});
const profile = z.object({
  files: count,
  unlocked: z.array(z.enum(unlockIds)),
  ledger: z.array(legacy),
});
const docket = z.object({
  id: z.string(),
  name: z.string(),
  procedure,
  papers: z.array(
    z.object({ id: document, values: z.partialRecord(field, z.string()) }),
  ),
  source: z.string(),
  ticket: count,
  color: count,
  face: count,
  speech: z.string(),
  bribe: z.enum(["coffee", "bill", "envelope", "trap"]).optional(),
  recoverable: z.boolean(),
  transfer: z.boolean(),
  observations: count,
  priorFindings: z.array(z.string()).optional(),
});
const settings = z.object({
  untimed: z.boolean(),
  sound: z.boolean(),
  scale: z.number().min(1).max(1.3),
  reducedMotion: z.boolean(),
});
const oldSave = z.object({
  version: z.literal(2),
  settings,
  profile: z.object({
    files: count,
    unlocked: z.array(z.string()),
    ledger: z.array(
      z.object({
        seed: count,
        name: z.string(),
        score: count,
        build: z.array(z.string()),
        result: historicalResult,
      }),
    ),
  }),
});
const record = z.object({
  version: z.literal(6),
  settings,
  profile,
  game: z
    .object({
      seed: count,
      day: count.max(auditDay),
      name: z.string(),
      legacy: legacy.optional(),
      unlocked: z.array(z.enum(unlockIds)),
      build: z.array(upgrade).max(6),
      streak: count,
      best: count,
      batch: count,
      lastProcedure: procedure.optional(),
      score: count,
      ink,
      result: result.optional(),
      week: z
        .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
        .default(1),
      warned: z.boolean().default(false),
      audit: z
        .object({
          sample: z.array(count),
          found: count,
          protected: count,
          limit: count.default(2),
          status: z
            .enum(["cleared", "warning", "dismissed"])
            .default("cleared"),
          fine: count.default(0),
        })
        .optional(),
      resolutionLogPartial: z.boolean().optional(),
      resolutions: z
        .array(
          z.object({
            day: count.max(auditDay),
            ticket: count,
            name: z.string(),
            decision,
            fault: z
              .enum(
                Object.keys(auditReasons) as Array<keyof typeof auditReasons>,
              )
              .optional(),
          }),
        )
        .default([]),
      protection: count,
      order: z.enum(orderIds),
      target: count,
      orderProgress: count,
      orderBroken: z.boolean(),
      draw: count,
      lastBribeHeat: count,
      erased: z.boolean(),
      usedDiscard: z.boolean(),
      phase: z.enum([
        "bulletin",
        "counter",
        "report",
        "improvement",
        "saturday",
        "household",
        "ending",
      ]),
      seconds: z.number().nonnegative(),
      queue: z.array(docket),
      returns: z.array(docket),
      current: z
        .object({
          docket,
          marked: z.array(z.string()),
          questioned: z.array(z.string()),
          stamp: decision.optional(),
          bribe: z.enum(["accept", "return", "report"]).optional(),
          bribeAward: count.optional(),
          revealed: z.boolean(),
          inspected: z.boolean(),
          falseMarks: count,
          backdated: z.boolean(),
        })
        .optional(),
      balance: z.number().int(),
      suspicion: count.max(100),
      report: z.object({
        correct: count,
        mistakes: count,
        served: count,
        fines: count,
        wage: count,
        salary: count.default(0),
        score: count,
        suspicionStart: count,
        orderMet: z.boolean().optional(),
        complaint: z.boolean(),
        accepted: count,
      }),
      outcome: z.array(z.object({ name: z.string(), decision })),
    })
    .nullable(),
});
export type Settings = z.infer<typeof settings>;
export type Save = {
  version: 6;
  game: Game | null;
  settings: Settings;
  profile: Profile;
};
let connection: Promise<IDBDatabase> | undefined;

function open() {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("vuelve-manana", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("save");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("IndexedDB blocked"));
  });
  return connection;
}

const oldEconomy = record.extend({ version: z.literal(3) });
const oldAudit = record.extend({ version: z.literal(4) });
const oldDiscipline = record.extend({ version: z.literal(5) });
const oldBribes: Record<BribeId, number> = {
  coffee: 2,
  bill: 5,
  envelope: 12,
  trap: 10,
};

function rescaleAttempt(game: Game): Game {
  const current = game.current;
  const priorBribe =
    current?.bribe === "accept" ? current.docket.bribe : undefined;
  const bribeAward = priorBribe
    ? Math.floor(
        oldBribes[priorBribe] * (game.build.includes("pocket") ? 1.5 : 1),
      ) * 10
    : undefined;
  const quotaCases =
    game.order === "quota" &&
    (game.phase === "bulletin" || game.phase === "counter")
      ? schedule(game.seed, game.day, game.legacy, game.suspicion).filter(
          (docket) =>
            docket.id === game.day + "-20" || docket.id === game.day + "-21",
        )
      : [];
  return {
    ...game,
    balance: game.balance * 10,
    resolutionLogPartial: game.day > 0 || game.report.served > 0,
    target: game.order === "quota" ? weekTerms.quota : game.target,
    queue: [...game.queue, ...quotaCases],
    current: current ? { ...current, bribeAward } : undefined,
    report: {
      ...game.report,
      wage: game.report.wage * 10,
      fines: game.report.fines * 10,
    },
  };
}

export function decodeSave(input: unknown): Save {
  const original = z
    .object({ version: z.literal(1), settings })
    .safeParse(input);
  if (original.success)
    return {
      version: 6,
      game: null,
      profile: emptyProfile,
      settings: original.data.settings,
    };
  const prior = oldSave.safeParse(input);
  if (prior.success) {
    const { profile } = prior.data;
    return {
      version: 6,
      game: null,
      settings: prior.data.settings,
      profile: {
        files:
          profile.files +
          profile.unlocked.filter((id) => id === "ink" || id === "friend")
            .length,
        unlocked: profile.unlocked.filter(
          (id): id is Profile["unlocked"][number] =>
            unlockIds.includes(id as Profile["unlocked"][number]),
        ),
        ledger: profile.ledger.map((entry) => ({
          ...entry,
          build: entry.build.filter((id): id is Game["build"][number] =>
            upgradeIds.includes(id as Game["build"][number]),
          ),
        })),
      },
    };
  }
  const previousEconomy = oldEconomy.safeParse(input);
  if (previousEconomy.success) {
    const { game, ...rest } = previousEconomy.data;
    return { ...rest, version: 6, game: game ? rescaleAttempt(game) : null };
  }
  const previousAudit = oldAudit.safeParse(input);
  if (previousAudit.success) {
    const { game, ...rest } = previousAudit.data;
    return {
      ...rest,
      version: 6,
      game: game
        ? {
            ...game,
            resolutionLogPartial: game.day > 0 || game.report.served > 0,
          }
        : null,
    };
  }
  const previousDiscipline = oldDiscipline.safeParse(input);
  if (previousDiscipline.success) {
    const { game, ...rest } = previousDiscipline.data;
    const migrated =
      game?.audit && game.result === "audit"
        ? { ...game, audit: { ...game.audit, status: "dismissed" as const } }
        : game;
    return { ...rest, version: 6, game: migrated };
  }
  return record.parse(input);
}

export async function read(): Promise<Save | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const request = db.transaction("save").objectStore("save").get("campaign");
    request.onsuccess = () => {
      if (request.result === undefined) {
        resolve(undefined);
        return;
      }
      try {
        resolve(decodeSave(request.result));
      } catch (error) {
        reject(error);
      }
    };
    request.onerror = () => reject(request.error);
  });
}

export async function write(value: Save) {
  const db = await open();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction("save", "readwrite");
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
    transaction.objectStore("save").put(value, "campaign");
  });
}
