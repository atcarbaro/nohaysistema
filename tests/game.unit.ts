import {
  assessAudit,
  resolutionFault,
  reviewScope,
  reviewWeek,
  type Resolution,
} from "../src/application/audit";
import { describe, expect, it } from "vitest";
import {
  orderComplete,
  start,
  transition,
  type Command,
  type Game,
} from "../src/application/game";
import { offers, quota, shiftLimit } from "../src/application/progression";
import {
  auditDay,
  bribes,
  bribeCash,
  orderIds,
  orderFor,
  upgradeIds,
  upgrades,
  weekTerms,
  type BribeId,
  type OrderId,
} from "../src/content/week";
import {
  evaluate,
  expected,
  findingId,
  rules,
  schedule,
  type Decision,
} from "../src/domain/rules";
import { decodeSave } from "../src/infrastructure/storage";

const apply = (game: Game, command: Command) =>
  transition(game, command, true)[0];
const open = (game: Game) => apply(game, { type: "OpenCounter" });
const call = (game: Game) => apply(game, { type: "CallNextCitizen" });

function submit(game: Game, override?: Decision) {
  const docket = game.current!.docket;
  const findings = evaluate(docket, game.day, game.seed);
  const stamped = apply(game, {
    type: "ApplyStamp",
    caseId: docket.id,
    decision: override ?? expected(docket, findings),
  });
  const command = {
    type: "SubmitApplication",
    caseId: docket.id,
    reasons: findings.map(findingId),
  } as const;
  const submitted = apply(stamped, command);
  expect(apply(submitted, command)).toBe(submitted);
  return submitted;
}
function withOffer(id: BribeId, seed = 151) {
  const game = open(start(seed));
  return call({
    ...game,
    queue: [{ ...game.queue[0], bribe: id }, ...game.queue.slice(1)],
  });
}
function withOrder(order: OrderId) {
  const game = call(open(start(5)));
  return { ...game, order, target: game.current!.docket.ticket };
}
function finishFriday(blue: boolean, seed = 151) {
  let game = start(seed);
  for (let day = 0; day <= auditDay; day++) {
    expect(game.day).toBe(day);
    expect(game.phase).toBe("bulletin");
    game = open(game);
    if (day === auditDay)
      game = blue
        ? apply(game, { type: "SetInk", ink: "Azul" })
        : {
            ...game,
            suspicion: 70,
            protection: 0,
            build: [],
            order: "backdate",
          };
    while (game.queue.length) game = submit(call(game));
    game = apply(game, { type: "CloseWorkday" });
    if (day === auditDay) return game;
    game = apply(game, { type: "ReadReport" });
    expect(offers(game)).toHaveLength(3);
    game = apply(game, { type: "ChooseUpgrade", id: offers(game)[0] });
  }
  throw new Error("Expected Friday");
}

describe("week content", () => {
  it("uses numbered circular precedence and schedules six defects and six special citizens", () => {
    expect(rules(auditDay, 567).fee).toBe(24);
    const cases = Array.from({ length: 20 }, (_, seed) =>
      [0, 1, 2, 3, 4].flatMap((day) =>
        schedule(seed, day).map((docket) => [seed, day, docket] as const),
      ),
    ).flat();
    expect(
      new Set(
        cases.flatMap(([seed, day, docket]) =>
          evaluate(docket, day, seed).map((issue) => issue.kind),
        ),
      ),
    ).toEqual(
      new Set([
        "mismatch",
        "fee",
        "expired",
        "edition",
        "missing",
        "signature",
      ]),
    );
    expect(new Set(cases.map(([, , docket]) => docket.source))).toEqual(
      new Set([
        "generated",
        "eulalia",
        "ruben",
        "nephew",
        "twins",
        "chato",
        "dog",
      ]),
    );
    expect(
      cases.filter(
        ([seed, , docket]) => seed === 0 && docket.source === "chato",
      ),
    ).toHaveLength(6);
    const firstPet = cases.find(
      ([seed, , docket]) => seed === 0 && docket.procedure === "pet",
    )!;
    expect(evaluate(firstPet[2], firstPet[1], firstPet[0])).toEqual([]);
  });

  it("makes all five orders, four bribes and three card colors available", () => {
    const days = [0, 1, 2, 3, 4];
    expect(new Set(days.map((day) => orderFor(7, day)))).toEqual(
      new Set(orderIds),
    );
    const offersByDay = days.map((day) =>
      schedule(7, day).flatMap((docket) =>
        docket.bribe ? [docket.bribe] : [],
      ),
    );
    expect(
      offersByDay.every((list) => list.length >= 1 && list.length <= 3),
    ).toBe(true);
    expect(new Set(offersByDay.flat())).toEqual(new Set(Object.keys(bribes)));
    expect(
      Object.values(upgrades)
        .map((card) => card.family)
        .sort(),
    ).toEqual(
      ["blue", "red", "yellow"].flatMap((color) => Array(4).fill(color)),
    );
  });
});

describe("economy", () => {
  it("uses real denominations, monetary order rewards, and the fixed costs", () => {
    expect(Object.keys(bribes).map((id) => bribeCash(id as BribeId))).toEqual([
      5, 20, 200, 100,
    ]);
    expect(bribes.envelope.tender.map((piece) => piece.value)).toEqual([
      100, 100,
    ]);
    expect(weekTerms).toMatchObject({ rent: 200, reroll: 10, extraCard: 50 });
    const minimum = apply(
      { ...open(start(22)), order: "backdate" },
      { type: "CloseWorkday" },
    );
    const maxShift = open(start(22));
    const maximum = apply(
      { ...maxShift, report: { ...maxShift.report, correct: 10, score: 250 } },
      { type: "CloseWorkday" },
    );
    expect(minimum.report.salary).toBe(40);
    expect(maximum.report.salary).toBe(70);
    const favorite = withOrder("recommend");
    expect(apply(favorite, { type: "CloseWorkday" }).report.fines).toBe(20);
    const backdate = withOrder("backdate");
    const dated = apply(backdate, {
      type: "Backdate",
      caseId: backdate.current!.docket.id,
    });
    const paid = apply(submit(dated), { type: "CloseWorkday" }).report;
    expect(paid.wage - paid.salary).toBe(20);
  });

  it("protects the five-sol coin with Cafecito and migrates a partially handled offer", () => {
    const game = { ...withOffer("coffee"), build: ["small" as const] };
    const caseId = game.current!.docket.id;
    const accepted = apply(game, {
      type: "ResolveBribe",
      caseId,
      choice: "accept",
    });
    expect(accepted).toMatchObject({ balance: 5, suspicion: 0 });
    const old = {
      ...accepted,
      balance: 12,
      current: { ...accepted.current, bribeAward: undefined },
    };
    const migrated = decodeSave({
      version: 3,
      game: old,
      settings: { untimed: true, sound: false, scale: 1, reducedMotion: false },
      profile: { files: 1, unlocked: [], ledger: [] },
    });
    expect(migrated).toMatchObject({
      version: 6,
      game: { balance: 120, current: { bribeAward: 20 } },
    });
    expect(submit(migrated.game!, "reject").balance).toBe(140);
  });
});

describe("work at the counter", () => {
  it("distinguishes matching and incompatible fields and recovers a marked inconsistency", () => {
    const seed = 51,
      day = 2;
    const docket = schedule(seed, day).find((item) => item.source === "twins")!;
    let game = call(open({ ...start(seed), day, queue: [docket] }));
    const compare = (field: "id" | "name", other: "id" | "name") =>
      transition(game, {
        type: "Inspect",
        caseId: docket.id,
        evidence: [
          { paper: "identity", field },
          { paper: "form", field: other },
        ],
      });
    expect(compare("name", "name")[1]).toEqual({ type: "MatchingFields" });
    expect(compare("id", "name")[1]).toEqual({ type: "IncompatibleFields" });
    const [marked, event] = compare("id", "id");
    expect(event).toEqual({ type: "Evidence", valid: true });
    game = apply(marked, {
      type: "Question",
      caseId: docket.id,
      finding: "mismatch:form:id",
    });
    expect(evaluate(game.current!.docket, day, seed)).toEqual([]);
  });

  it.each(Object.keys(bribes) as BribeId[])(
    "applies the amount and risk of %s exactly once",
    (id) => {
      let game = withOffer(id);
      const caseId = game.current!.docket.id;
      const accept = {
        type: "ResolveBribe",
        caseId,
        choice: "accept",
      } as const;
      if (bribes[id].hidden) {
        expect(apply(game, accept)).toBe(game);
        game = apply(game, { type: "RevealBribe", caseId });
      }
      const credited = apply(game, accept);
      expect(credited.balance).toBe(bribeCash(id));
      expect(credited.suspicion).toBe(bribes[id].suspicion);
      expect(apply(credited, accept)).toBe(credited);
      expect(submit(credited, "reject").balance).toBe(bribeCash(id) * 2);
    },
  );

  it("returns without cash and reports for −8 suspicion", () => {
    const game = { ...withOffer("envelope"), suspicion: 12 };
    const caseId = game.current!.docket.id;
    expect(
      apply(game, { type: "ResolveBribe", caseId, choice: "return" }),
    ).toMatchObject({ suspicion: 12, balance: 0 });
    expect(
      apply(game, { type: "ResolveBribe", caseId, choice: "report" }),
    ).toMatchObject({ suspicion: 4, balance: 0 });
  });

  it("detains an employee immediately when accepting the trap at critical suspicion", () => {
    const game: Game = {
      ...withOffer("trap"),
      suspicion: 85,
      order: "backdate",
    };
    const caseId = game.current!.docket.id;
    const survived = apply(
      { ...game, suspicion: 84 },
      { type: "ResolveBribe", caseId, choice: "accept" },
    );
    expect(survived).toMatchObject({ suspicion: 99, phase: "counter" });
    const detained = apply(game, {
      type: "ResolveBribe",
      caseId,
      choice: "accept",
    });
    expect(detained).toMatchObject({
      suspicion: 100,
      result: "suspicion",
      phase: "report",
    });
    expect(apply(detained, { type: "ReadReport" }).phase).toBe("ending");
  });

  it("changes order outcomes according to the player's actual actions", () => {
    const recommended = withOrder("recommend");
    expect(orderComplete(submit(recommended, "approve"))).toBe(true);
    const inspected = apply(recommended, {
      type: "Inspect",
      caseId: recommended.current!.docket.id,
      evidence: [{ paper: "identity", field: "id" }],
    });
    expect(orderComplete(submit(inspected, "approve"))).toBe(false);
    const license = {
      ...withOrder("freeze"),
      queue: schedule(5, 0).filter((docket) => docket.procedure === "license"),
      current: undefined,
    };
    expect(orderComplete(submit(call(license), "reject"))).toBe(true);
    expect(orderComplete(submit(call(license), "approve"))).toBe(false);
    const quantity = withOrder("quota");
    expect(quota({ ...quantity, build: ["quota"] })).toBeLessThan(
      quota(quantity),
    );
    expect(
      orderComplete({
        ...quantity,
        report: { ...quantity.report, served: quota(quantity) },
      }),
    ).toBe(true);
    const dated = withOrder("backdate");
    const backdated = apply(dated, {
      type: "Backdate",
      caseId: dated.current!.docket.id,
    });
    expect(orderComplete(submit(backdated, "approve"))).toBe(true);
    const lost = withOrder("lose");
    const filed = apply(lost, {
      type: "Discard",
      caseId: lost.current!.docket.id,
    });
    expect(orderComplete(filed)).toBe(true);
    expect(apply(filed, { type: "CloseWorkday" }).protection).toBe(1);
  });

  it("closes at 17:00 and carries the interrupted docket without creating extra shifts", () => {
    const game = call(open(start(44)));
    const [closed] = transition(game, {
      type: "Tick",
      day: 0,
      seconds: shiftLimit(game),
    });
    expect(closed.phase).toBe("report");
    expect(closed.returns[0].id).toBe(game.current?.docket.id);
  });

  it("charges only a distinct reroll, and requires a discard when the six-card limit is full", () => {
    const game = { ...start(17), phase: "improvement" as const, balance: 20 };
    const rerolled = apply(game, { type: "Reroll" });
    expect(rerolled.balance).toBe(10);
    expect(offers(rerolled).some((id) => !offers(game).includes(id))).toBe(
      true,
    );
    const full = {
      ...game,
      unlocked: ["notary", "pocket", "union", "cover", "photos"] as const,
    };
    const complete = {
      ...full,
      unlocked: [...full.unlocked],
      build: upgradeIds.slice(0, 6),
    };
    const id = offers(complete)[0];
    expect(apply(complete, { type: "ChooseUpgrade", id })).toBe(complete);
    expect(
      apply(complete, { type: "ChooseUpgrade", id, replace: complete.build[0] })
        .build,
    ).toHaveLength(6);
  });
});

describe("the Friday review", () => {
  const history: Resolution[] = Array.from({ length: 12 }, (_, i) => ({
    day: Math.floor(i / 3),
    ticket: 100 + i,
    name: "Firma " + i,
    decision: "approve",
    fault: i < 3 ? "irregularApproval" : undefined,
  }));

  it("samples one quarter, half, or all distinct weekly resolutions by suspicion", () => {
    expect(
      [30, 31, 60, 61, 99].map((suspicion) => reviewScope(suspicion).divisor),
    ).toEqual([4, 2, 2, 1, 1]);
    const small = reviewWeek(9, history, 30, 0);
    const medium = reviewWeek(9, history, 60, 0);
    const full = reviewWeek(9, history, 99, 0);
    expect([
      small.sample.length,
      medium.sample.length,
      full.sample.length,
    ]).toEqual([3, 6, 12]);
    expect(new Set(full.sample).size).toBe(12);
    expect(small.sample.every((index) => medium.sample.includes(index))).toBe(
      true,
    );
    expect(full.found).toBe(3);
    expect(reviewWeek(9, history, 99, 1)).toMatchObject({
      found: 3,
      protected: 1,
    });
  });

  it("only records wrongful approvals, wrongful rejections and the Friday stamp rule", () => {
    expect(resolutionFault(0, "approve", true, "Negra")).toBe(
      "irregularApproval",
    );
    expect(resolutionFault(0, "reject", false, "Negra")).toBe(
      "wrongfulRejection",
    );
    expect(resolutionFault(0, "observe", false, "Negra")).toBeUndefined();
    expect(resolutionFault(0, "refer", true, "Negra")).toBeUndefined();
    expect(resolutionFault(auditDay, "observe", true, "Negra")).toBe(
      "wrongInk",
    );
    expect(resolutionFault(auditDay, "approve", false, "Azul")).toBeUndefined();
    const bribed = withOffer("envelope");
    const accepted = apply(bribed, {
      type: "ResolveBribe",
      caseId: bribed.current!.docket.id,
      choice: "accept",
    });
    expect(submit(accepted).resolutions[0].fault).toBeUndefined();
  });

  it("applies strict limits of 6, 5, 4 and 3 after protection", () => {
    const review = { sample: [], found: 7, protected: 1 };
    expect(assessAudit(review, 1, false)).toMatchObject({
      limit: 6,
      status: "cleared",
      fine: 0,
    });
    expect(assessAudit(review, 2, false)).toMatchObject({
      limit: 5,
      status: "warning",
      fine: 50,
    });
    expect(assessAudit({ ...review, found: 5 }, 3, false)).toMatchObject({
      limit: 4,
      status: "cleared",
    });
    expect(assessAudit({ ...review, found: 4 }, 4, true)).toMatchObject({
      limit: 3,
      status: "cleared",
    });
    expect(assessAudit({ ...review, found: 5 }, 4, true)).toMatchObject({
      limit: 3,
      status: "dismissed",
      fine: 0,
    });
  });

  it("charges S/ 50 only on the first Friday excess and dismisses on a later excess", () => {
    const resolutions = history.map((entry, index) => ({
      ...entry,
      fault: index < 7 ? ("irregularApproval" as const) : undefined,
    }));
    const active = {
      ...open(start(9)),
      balance: 220,
      suspicion: 99,
      order: "backdate" as const,
      resolutions,
    };
    const hold = { ...active, report: { ...active.report, accepted: 1 } };
    expect(apply(hold, { type: "CloseWorkday" }).result).toBeUndefined();
    const friday = { ...hold, day: auditDay };
    const warned = apply(friday, { type: "CloseWorkday" });
    expect(warned).toMatchObject({
      suspicion: 99,
      balance: 210,
      warned: true,
      audit: { found: 7, protected: 0, status: "warning", limit: 6, fine: 50 },
    });
    expect(warned.result).toBeUndefined();
    expect(apply(warned, { type: "CloseWorkday" })).toBe(warned);
    expect(apply(warned, { type: "ReadReport" }).phase).toBe("improvement");
    expect(
      apply({ ...friday, balance: 0 }, { type: "CloseWorkday" }).balance,
    ).toBe(-10);
    expect(
      apply({ ...friday, protection: 1 }, { type: "CloseWorkday" }),
    ).toMatchObject({
      result: "passed",
      balance: 260,
      audit: { found: 7, protected: 1, status: "cleared" },
    });
    expect(
      apply({ ...friday, week: 2, warned: true }, { type: "CloseWorkday" }),
    ).toMatchObject({
      result: "audit",
      balance: 260,
      audit: { limit: 5, status: "dismissed", fine: 0 },
    });
  });
});

describe("Friday, rent and persistence", () => {
  it.each([true, false])(
    "resolves a full five-day week with blue stamps=%s",
    (blue) => {
      let game = finishFriday(blue);
      expect(game.day).toBe(4);
      expect(game.audit?.status).toBe(blue ? "cleared" : "warning");
      const warned = game.warned;
      game = apply(game, { type: "ReadReport" });
      {
        expect(game.phase).toBe("improvement");
        expect(game.balance).toBeGreaterThanOrEqual(weekTerms.rent);
        game = apply(game, { type: "ChooseUpgrade", id: offers(game)[0] });
        expect(game.phase).toBe("saturday");
        const sunday = apply(game, { type: "SkipSaturday" });
        expect(
          apply({ ...sunday, balance: 199 }, { type: "SettleRent" }).result,
        ).toBe("eviction");
        game = apply(sunday, { type: "SettleRent" });
        expect(game.balance).toBe(sunday.balance - 200);
        expect(game.warned).toBe(warned);
      }
      expect(game.phase).toBe("ending");
      const settings = {
        untimed: true,
        sound: false,
        scale: 1,
        reducedMotion: false,
      };
      expect(
        decodeSave(
          structuredClone({
            version: 6,
            game,
            settings,
            profile: { files: 2, unlocked: [], ledger: [] },
          }),
        ).game?.result,
      ).toBe(game.result);
      const prior = decodeSave({
        version: 2,
        settings,
        profile: { files: 2, unlocked: ["notary", "friend"], ledger: [] },
      });
      expect(prior).toMatchObject({
        game: null,
        settings,
        profile: { files: 3, unlocked: ["notary"] },
      });
    },
  );
});
