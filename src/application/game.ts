import {
  authored,
  defects,
  type Defect,
  type Procedure,
  type DocumentId,
  type Field,
} from "../content/campaign";
import {
  correct,
  evaluate,
  expected,
  findingId,
  sameKey,
  schedule,
  type Decision,
  type Docket,
} from "../domain/rules";
import {
  auditDay,
  bribes,
  bribeCash,
  orderFor,
  orders,
  roll,
  weekTerms,
  type Legacy,
  type OrderId,
  type Result,
  type UnlockId,
  type UpgradeId,
  type WeekNumber,
} from "../content/week";
import {
  has,
  multiplier,
  offers,
  quota,
  rerollDraw,
  shiftLimit,
} from "./progression";

import {
  assessAudit,
  resolutionFault,
  reviewWeek,
  type Audit,
  type Resolution,
} from "./audit";

export type Phase =
  | "bulletin"
  | "counter"
  | "report"
  | "improvement"
  | "saturday"
  | "household"
  | "ending";
export type Evidence = { paper: DocumentId; field?: Field };
export type Bribe = "accept" | "return" | "report";
export type Command =
  | {
      type:
        | "OpenCounter"
        | "CallNextCitizen"
        | "CloseWorkday"
        | "ReadReport"
        | "Reroll"
        | "EraseBribe"
        | "SkipSaturday"
        | "SettleRent";
    }
  | { type: "ChooseUpgrade"; id: UpgradeId; replace?: UpgradeId }
  | { type: "SetInk"; ink: "Azul" | "Negra" }
  | { type: "Tick"; seconds: number; day: number }
  | { type: "Inspect"; caseId: string; evidence: Evidence[] }
  | { type: "Question"; caseId: string; finding: string }
  | { type: "RevealBribe"; caseId: string }
  | { type: "ResolveBribe"; caseId: string; choice: Bribe }
  | { type: "Backdate" | "Discard"; caseId: string }
  | { type: "ApplyStamp"; caseId: string; decision: Decision }
  | { type: "SubmitApplication"; caseId: string; reasons: string[] };
export type GameEvent =
  | { type: "Evidence"; valid: boolean }
  | { type: "IncompatibleFields" | "MatchingFields" }
  | { type: "Dialogue"; answer: string }
  | { type: "Stamp"; decision: Decision }
  | { type: "Decision"; decision: Decision; correct: boolean; fault: boolean }
  | { type: "Bribe"; choice: Bribe }
  | { type: "Closed"; timed: boolean }
  | { type: "Notice"; text: string };

export type Report = {
  correct: number;
  mistakes: number;
  served: number;
  fines: number;
  wage: number;
  salary: number;
  score: number;
  suspicionStart: number;
  orderMet?: boolean;
  complaint: boolean;
  accepted: number;
};
type Encounter = {
  docket: Docket;
  marked: string[];
  questioned: string[];
  stamp?: Decision;
  bribe?: Bribe;
  bribeAward?: number;
  revealed: boolean;
  inspected: boolean;
  falseMarks: number;
  backdated: boolean;
};
export type Game = {
  seed: number;
  name: string;
  legacy?: Legacy;
  unlocked: UnlockId[];
  build: UpgradeId[];
  streak: number;
  best: number;
  batch: number;
  lastProcedure?: Procedure;
  score: number;
  ink: "Azul" | "Negra";
  result?: Result;
  week: WeekNumber;
  warned: boolean;
  audit?: Audit;
  resolutions: Resolution[];
  resolutionLogPartial?: boolean;
  protection: number;
  order: OrderId;
  target: number;
  orderProgress: number;
  orderBroken: boolean;
  draw: number;
  lastBribeHeat: number;
  erased: boolean;
  usedDiscard: boolean;
  day: number;
  phase: Phase;
  seconds: number;
  queue: Docket[];
  current?: Encounter;
  returns: Docket[];
  balance: number;
  suspicion: number;
  report: Report;
  outcome: { name: string; decision: Decision }[];
};

function blankReport(suspicionStart: number): Report {
  return {
    correct: 0,
    mistakes: 0,
    served: 0,
    fines: 0,
    wage: 0,
    salary: 0,
    score: 0,
    suspicionStart,
    complaint: false,
    accepted: 0,
  };
}
function setupOrder(seed: number, day: number, queue: Docket[]) {
  const order = orderFor(seed, day);
  const candidate =
    queue.find((docket) => docket.id === day + "-4") ?? queue[0];
  return {
    order,
    target: order === "quota" ? weekTerms.quota : candidate.ticket,
    orderProgress: 0,
    orderBroken: false,
  };
}
export function start(
  seed: number,
  unlocked: UnlockId[] = [],
  legacy?: Legacy,
): Game {
  const queue = schedule(seed, 0);
  return {
    ...setupOrder(seed, 0, queue),
    seed,
    unlocked,
    legacy,
    name: [
      "Alex Paredes",
      "Carmen Vega",
      "Julián Poma",
      "Noa Flores",
      "Ariel Ríos",
    ][seed % 5],
    build: [],
    streak: 0,
    best: 0,
    batch: 0,
    score: 0,
    ink: "Negra",
    week: 1,
    warned: false,
    resolutions: [],
    protection: 0,
    draw: 0,
    erased: false,
    usedDiscard: false,
    lastBribeHeat: 0,
    day: 0,
    phase: "bulletin",
    seconds: 0,
    queue,
    returns: [],
    balance: 0,
    suspicion: 0,
    report: blankReport(0),
    outcome: [],
  };
}

export function lineMood(game: Game, docket: Docket) {
  const wait = game.seconds + 55 * docket.observations;
  return wait >= 190 ? "Al límite" : wait >= 105 ? "Impaciente" : "En espera";
}
export function orderComplete(game: Game) {
  if (game.order === "quota") return game.report.served >= quota(game);
  return game.orderProgress > 0 && !game.orderBroken;
}
const bound = (value: number) => Math.max(0, Math.min(100, value));

function close(game: Game, timed: boolean): [Game, GameEvent] {
  const audit = game.day === auditDay;
  const order = orders[game.order];
  const met = orderComplete(game);
  const earnedProtection = met
    ? order.protection * (has(game, "trust") ? 2 : 1)
    : 0;
  const protection = game.protection + earnedProtection;
  const tariff = has(game, "tariff") ? game.report.served * 2 : 0;
  const charged =
    game.suspicion +
    (met || has(game, "photos") ? 0 : order.heat) +
    (tariff > 0 ? 2 : 0);
  const detained = charged >= weekTerms.detention;
  const cooling = detained
    ? 0
    : (game.report.accepted === 0 ? 5 : 0) +
      earnedProtection * weekTerms.protectionCooling;
  const suspicion = bound(charged - cooling);
  const review =
    audit && !detained
      ? assessAudit(
          reviewWeek(
            game.seed,
            game.resolutions,
            suspicion,
            protection + Number(has(game, "union")),
          ),
          game.week,
          game.warned,
        )
      : undefined;
  const fines = met || has(game, "photos") ? 0 : order.fine;
  const salary = Math.min(
    weekTerms.salaryMax,
    weekTerms.salaryMin +
      game.report.correct * 3 +
      Math.floor(game.report.score / 25),
  );
  const wage = Math.max(0, salary + (met ? order.pay : 0) + tariff - fines);
  const result: Result | undefined = detained
    ? "suspicion"
    : review?.status === "dismissed"
      ? "audit"
      : review?.status === "cleared"
        ? "passed"
        : undefined;
  const interrupted =
    game.current && !audit
      ? [
          {
            ...game.current.docket,
            observations: game.current.docket.observations + 1,
            bribe: game.current.bribe ? undefined : game.current.docket.bribe,
          },
        ]
      : [];
  return [
    {
      ...game,
      report: { ...game.report, salary, wage, fines, orderMet: met },
      lastBribeHeat: Math.max(0, game.lastBribeHeat - cooling),
      suspicion,
      audit: review,
      warned: game.warned || review?.status === "warning",
      protection,
      result,
      balance: game.balance + wage - (review?.fine ?? 0),
      phase: "report",
      current: undefined,
      queue: [],
      returns: audit ? [] : [...game.returns, ...interrupted],
    },
    { type: "Closed", timed },
  ];
}

function nextShift(game: Game): Game {
  const day = game.day + 1;
  const next = schedule(game.seed, day, game.legacy, game.suspicion);
  const backlog = game.returns.filter(
    (docket, index, all) =>
      all.findIndex((other) => other.id === docket.id) === index,
  );
  const arriving = day === auditDay ? [] : backlog.slice(0, 2);
  const queue = [
    ...arriving,
    ...next.filter(
      (item) =>
        !arriving.some(
          (docket) =>
            item.source !== "generated" &&
            item.source !== "chato" &&
            item.source === docket.source,
        ),
    ),
  ];
  return {
    ...game,
    ...setupOrder(game.seed, day, queue),
    day,
    queue,
    returns: backlog.slice(arriving.length),
    report: blankReport(game.suspicion),
    phase: "bulletin",
    seconds: 0,
    ink: "Negra",
    usedDiscard: false,
    draw: 0,
  };
}

function heat(game: Game, event: GameEvent): [Game, GameEvent] {
  return game.suspicion >= weekTerms.detention
    ? close(game, false)
    : [game, event];
}

export function transition(
  game: Game,
  command: Command,
  untimed = false,
): [Game, GameEvent?] {
  const ignored: [Game] = [game];
  if (command.type === "OpenCounter" && game.phase === "bulletin")
    return [{ ...game, phase: "counter" }];
  if (command.type === "ReadReport" && game.phase === "report")
    return [
      {
        ...game,
        phase:
          game.result && game.result !== "passed" ? "ending" : "improvement",
      },
    ];
  if (
    command.type === "Reroll" &&
    game.phase === "improvement" &&
    game.balance >= weekTerms.reroll
  ) {
    const draw = rerollDraw(game);
    return draw === undefined
      ? ignored
      : [{ ...game, draw, balance: game.balance - weekTerms.reroll }];
  }
  if (
    command.type === "ChooseUpgrade" &&
    (game.phase === "improvement" || game.phase === "saturday")
  ) {
    const saturday = game.phase === "saturday";
    const cost = saturday ? weekTerms.extraCard : 0;
    if (
      !offers(game, game.draw + (saturday ? 101 : 0)).includes(command.id) ||
      game.balance < cost
    )
      return ignored;
    const full = game.build.length >= weekTerms.cardLimit;
    if (full && (!command.replace || !has(game, command.replace)))
      return ignored;
    const updated = {
      ...game,
      build: [
        ...game.build.filter((id) => !full || command.replace !== id),
        command.id,
      ],
      balance: game.balance - cost,
    };
    if (saturday) return [{ ...updated, phase: "household" }];
    return [
      game.day === auditDay
        ? { ...updated, phase: "saturday" }
        : nextShift(updated),
    ];
  }
  if (command.type === "SkipSaturday" && game.phase === "saturday")
    return [{ ...game, phase: "household" }];
  if (command.type === "SettleRent" && game.phase === "household") {
    const paid = game.balance >= weekTerms.rent;
    return [
      {
        ...game,
        phase: "ending",
        result: paid ? "passed" : "eviction",
        balance: paid ? game.balance - weekTerms.rent : game.balance,
      },
    ];
  }
  if (game.phase !== "counter") return ignored;
  const current = game.current;
  if (
    command.type === "Tick" &&
    !untimed &&
    game.day === command.day &&
    command.seconds > 0 &&
    (current || game.queue.length)
  ) {
    const limit = shiftLimit(game);
    const seconds = Math.min(limit, game.seconds + command.seconds);
    return seconds >= limit
      ? close({ ...game, seconds }, true)
      : [{ ...game, seconds }];
  }
  if (
    command.type === "CloseWorkday" &&
    (untimed || (!current && !game.queue.length))
  )
    return close(game, false);
  if (
    command.type === "EraseBribe" &&
    has(game, "cover") &&
    !game.erased &&
    game.lastBribeHeat &&
    game.suspicion
  )
    return [
      {
        ...game,
        suspicion: bound(game.suspicion - game.lastBribeHeat),
        erased: true,
        lastBribeHeat: 0,
      },
      {
        type: "Notice",
        text: "El asiento del último soborno quedó en blanco.",
      },
    ];
  if (
    command.type === "SetInk" &&
    game.day === auditDay &&
    command.ink !== game.ink
  )
    return [
      {
        ...game,
        ink: command.ink,
        current: current ? { ...current, stamp: undefined } : undefined,
      },
    ];
  if (command.type === "CallNextCitizen" && !current && game.queue.length) {
    const [docket, ...queue] = game.queue;
    const marked = has(game, "notary")
      ? evaluate(docket, game.day, game.seed)
          .filter((finding) => finding.kind === "signature")
          .map(findingId)
      : [];
    return [
      {
        ...game,
        queue,
        current: {
          docket,
          marked,
          questioned: [],
          revealed: !docket.bribe || !bribes[docket.bribe].hidden,
          falseMarks: 0,
          inspected: false,
          backdated: false,
        },
      },
    ];
  }
  if (
    !current ||
    !("caseId" in command) ||
    command.caseId !== current.docket.id
  )
    return ignored;
  const docket = current.docket;
  const findings = evaluate(docket, game.day, game.seed);
  const targeted = docket.ticket === game.target;
  if (command.type === "Inspect") {
    const inspected = { ...current, inspected: true };
    game = { ...game, current: inspected };
    if (command.evidence.length === 2) {
      const [left, right] = command.evidence;
      const counterpart = left.field === "destination" ? "address" : "identity";
      const comparable =
        left.field === right.field &&
        (left.field === "name" ||
          left.field === "id" ||
          left.field === "destination") &&
        ((left.paper === "form" && right.paper === counterpart) ||
          (right.paper === "form" && left.paper === counterpart));
      if (!comparable) return [game, { type: "IncompatibleFields" }];
    }
    const matched = findings.filter((finding) => {
      if (!command.evidence.some((entry) => sameKey(entry, finding)))
        return false;
      if (finding.kind !== "mismatch") return command.evidence.length === 1;
      const paper = finding.field === "destination" ? "address" : "identity";
      return (
        command.evidence.length === 2 &&
        command.evidence.some((entry) =>
          sameKey(entry, { paper, field: finding.field }),
        )
      );
    });
    if (matched.length)
      return [
        {
          ...game,
          current: {
            ...inspected,
            marked: [
              ...new Set([...current.marked, ...matched.map(findingId)]),
            ],
          },
        },
        { type: "Evidence", valid: true },
      ];
    if (command.evidence.length === 2)
      return [game, { type: "MatchingFields" }];
    const seconds = untimed ? game.seconds : game.seconds + 8;
    const [advanced, event] =
      seconds > game.seconds
        ? transition(game, { type: "Tick", seconds: 8, day: game.day }, untimed)
        : [game];
    return [
      advanced.current
        ? {
            ...advanced,
            current: { ...inspected, falseMarks: current.falseMarks + 1 },
          }
        : advanced,
      event ?? { type: "Evidence", valid: false },
    ];
  }
  if (
    command.type === "Question" &&
    current.marked.includes(command.finding) &&
    !current.questioned.includes(command.finding)
  ) {
    const finding = findings.find(
      (item) => findingId(item) === command.finding,
    );
    if (!finding) return ignored;
    const response =
      finding.field === "ink"
        ? "En orientación solo me prestaron un lapicero negro."
        : dialogue(docket, finding.kind);
    const updated =
      docket.recoverable &&
      (finding.kind === "missing" ||
        (docket.source === "twins" && finding.kind === "mismatch"))
        ? correct(docket, game.day, [finding], game.seed)
        : docket;
    return [
      {
        ...game,
        current: {
          ...current,
          docket: updated,
          questioned: [...current.questioned, command.finding],
        },
      },
      { type: "Dialogue", answer: response },
    ];
  }

  if (command.type === "RevealBribe" && docket.bribe && !current.revealed)
    return [{ ...game, current: { ...current, revealed: true } }];
  if (
    command.type === "ResolveBribe" &&
    docket.bribe &&
    current.revealed &&
    !current.bribe
  ) {
    const offer = bribes[docket.bribe];
    const accept = command.choice === "accept";
    const cash = bribeCash(docket.bribe);
    const small =
      offer.tender.every((piece) => piece.kind === "coin") &&
      cash <= 5 &&
      has(game, "small");
    const award = accept
      ? Math.floor(cash * (has(game, "pocket") ? 1.5 : 1))
      : 0;
    const raised = small
      ? 0
      : Math.ceil(offer.suspicion * (has(game, "pocket") ? 1.25 : 1));
    return heat(
      {
        ...game,
        current: { ...current, bribe: command.choice, bribeAward: award },
        balance: game.balance + award,
        suspicion: bound(
          game.suspicion +
            (accept ? raised : command.choice === "report" ? -8 : 0),
        ),
        lastBribeHeat:
          accept && raised
            ? raised
            : Math.max(
                0,
                game.lastBribeHeat - (command.choice === "report" ? 8 : 0),
              ),
        report: {
          ...game.report,
          accepted: game.report.accepted + Number(accept),
        },
      },
      { type: "Bribe", choice: command.choice },
    );
  }
  if (
    command.type === "Backdate" &&
    game.order === "backdate" &&
    targeted &&
    !current.backdated
  )
    return [
      { ...game, current: { ...current, backdated: true } },
      { type: "Notice", text: "La resolución lleva fecha de ayer." },
    ];
  if (command.type === "Discard") {
    const official = game.order === "lose" && targeted;
    const shielded = has(game, "lost") && !game.usedDiscard;
    if (!official && !shielded) return ignored;
    return heat(
      {
        ...game,
        current: undefined,
        orderProgress: game.orderProgress + Number(official),
        orderBroken:
          game.orderBroken ||
          (game.order === "freeze" && docket.procedure === "license"),
        usedDiscard: game.usedDiscard || shielded,
        streak: shielded ? game.streak : 0,
        batch: shielded ? game.batch : 0,
        suspicion: bound(game.suspicion + (shielded ? 0 : 3)),
      },
      { type: "Notice", text: "El expediente quedó en la papelera." },
    );
  }
  if (command.type === "ApplyStamp") {
    if (current.stamp === command.decision) return ignored;
    if (!untimed && !has(game, "quick") && !current.stamp) {
      const advanced = transition(
        game,
        { type: "Tick", seconds: 2, day: game.day },
        untimed,
      );
      game = advanced[0];
      if (!game.current || game.phase !== "counter") return advanced;
    }
    return [
      { ...game, current: { ...current, stamp: command.decision } },
      { type: "Stamp", decision: command.decision },
    ];
  }
  if (command.type === "SubmitApplication" && current.stamp) {
    const decision = current.stamp;
    const cited = new Set(command.reasons);
    if (decision === "observe" && !cited.size) return ignored;
    const selected = findings.filter((finding) =>
      cited.has(findingId(finding)),
    );
    const valid =
      decision === expected(docket, findings) &&
      (decision !== "observe" ||
        (selected.length === findings.length &&
          cited.size === findings.length)) &&
      (game.day !== auditDay || game.ink === "Azul");
    const fault = resolutionFault(
      game.day,
      decision,
      findings.length > 0,
      game.ink,
    );
    const batch = game.lastProcedure === docket.procedure ? game.batch + 1 : 1;
    const streak = valid ? game.streak + 1 : 0;
    const found = current.marked.filter(
      (item) =>
        current.questioned.includes(item) ||
        findings.some((finding) => findingId(finding) === item),
    ).length;
    const perfect =
      findings.length > 0 &&
      !current.falseMarks &&
      findings.every((finding) => current.marked.includes(findingId(finding)));
    const rescued =
      current.questioned.length && decision === "approve" && docket.recoverable;
    const points = valid
      ? Math.floor(
          (10 + 5 * found + (rescued ? 5 : 0)) *
            multiplier(streak, batch) *
            (perfect ? 2 : 1),
        )
      : 0;
    const returns =
      decision === "observe" && game.day !== auditDay
        ? [
            ...game.returns,
            {
              ...correct(docket, game.day + 1, selected, game.seed),
              observations: docket.observations + 1,
              priorFindings: [...cited],
              speech:
                "Regresé con las subsanaciones que anotó. ¿Puede revisar el expediente?",
              bribe: undefined,
            },
          ]
        : game.returns;
    const freeze = game.order === "freeze" && docket.procedure === "license";
    const obeyed =
      (freeze && decision === "reject") ||
      (targeted &&
        ((game.order === "recommend" &&
          decision === "approve" &&
          !current.inspected &&
          !current.questioned.length) ||
          (game.order === "backdate" && current.backdated)));
    const double =
      current.bribe === "accept" && decision === "reject" && docket.bribe;
    const complaint = Boolean(
      double &&
      (docket.bribe === "trap" || roll(game.seed, docket.ticket) % 2 === 0),
    );
    return heat(
      {
        ...game,
        returns,
        resolutions: [
          ...game.resolutions,
          {
            day: game.day,
            name: docket.name,
            ticket: docket.ticket,
            decision,
            fault,
          },
        ],
        suspicion: bound(
          game.suspicion +
            Number(!valid && decision === "approve") * 3 +
            Number(current.backdated) * 3 +
            Number(complaint) * 8,
        ),
        balance:
          game.balance +
          (double ? (current.bribeAward ?? bribeCash(double)) : 0),
        orderProgress: game.orderProgress + Number(obeyed),
        orderBroken: game.orderBroken || (freeze && decision !== "reject"),
        streak,
        batch: valid ? batch : 0,
        lastProcedure: docket.procedure,
        score: game.score + points,
        best: Math.max(game.best, streak),
        current: undefined,
        report: {
          ...game.report,
          served: game.report.served + 1,
          correct: game.report.correct + Number(valid),
          mistakes: game.report.mistakes + Number(Boolean(fault)),
          complaint: complaint || game.report.complaint,
          score: game.report.score + points,
        },
        outcome:
          docket.source === "generated"
            ? game.outcome
            : [...game.outcome, { name: docket.name, decision }],
      },
      complaint
        ? {
            type: "Notice",
            text: "El ciudadano denunció el soborno. +8 de sospecha.",
          }
        : { type: "Decision", decision, correct: valid, fault: Boolean(fault) },
    );
  }
  return ignored;
}

function dialogue(docket: Docket, kind: Defect) {
  return authored[docket.source]?.answer ?? defects[kind].answer;
}
