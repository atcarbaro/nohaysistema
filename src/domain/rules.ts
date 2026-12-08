import {
  authored,
  bulletinFor,
  days,
  generator,
  procedures,
  type Defect,
  type DocumentId,
  type Field,
  type Procedure,
} from "../content/campaign";

import {
  auditDay,
  orderFor,
  roll,
  type Legacy,
  type BribeId,
  weekTerms,
} from "../content/week";

export type Paper = { id: DocumentId; values: Partial<Record<Field, string>> };
export type Docket = {
  id: string;
  name: string;
  procedure: Procedure;
  papers: Paper[];
  source: string;
  ticket: number;
  color: number;
  face: number;
  speech: string;
  bribe?: BribeId;
  recoverable: boolean;
  transfer: boolean;
  observations: number;
  priorFindings?: string[];
};
export type Decision = "approve" | "observe" | "reject" | "refer";
export type Finding = { kind: Defect; paper: DocumentId; field?: Field };

const rules = (day: number, seed = 0) => {
  const current = { edition: "3A", fee: 20, medical: false, validDays: 30 };
  for (const { rule } of days
    .slice(0, day + 1)
    .flatMap((_, index) => bulletinFor(index, seed).circulars)
    .sort((a, b) => a.number - b.number)) {
    switch (rule.key) {
      case "edition":
        current.edition = rule.value;
        break;
      case "fee":
        current.fee = rule.value;
        break;
      case "medical":
        current.medical = rule.value;
        break;
      case "validDays":
        current.validDays = rule.value;
        break;
    }
  }
  return current;
};
export { rules };
export const date = (offset: number) =>
  new Date(Date.UTC(2026, 11, 7 + offset)).toISOString().slice(0, 10);
export const signature = "ARQ-047";
export const findPaper = (docket: Docket, id: DocumentId) =>
  docket.papers.find((paper) => paper.id === id);
export function evaluate(docket: Docket, day: number, seed = 0): Finding[] {
  const active = rules(day, seed);
  const results: Finding[] = procedures[docket.procedure].documents
    .filter((id) => !findPaper(docket, id))
    .map((paper) => ({ kind: "missing", paper }));
  const add = (kind: Defect, paper: DocumentId, field: Field) =>
    results.push({ kind, paper, field });
  const identity = findPaper(docket, "identity")?.values;
  const form = findPaper(docket, "form")?.values;
  const address = findPaper(docket, "address")?.values;
  const affidavit = findPaper(docket, "affidavit")?.values;
  const receipt = findPaper(docket, "receipt")?.values;
  if (form && identity) {
    for (const field of ["name", "id"] as const)
      if (form[field] !== identity[field]) add("mismatch", "form", field);
  }
  if (form && form.edition !== active.edition)
    add("edition", "form", "edition");
  if (identity && (identity.validUntil ?? "") < date(day))
    add("expired", "identity", "validUntil");
  if (
    address &&
    ((address.issued ?? "") < date(day - active.validDays) ||
      (address.issued ?? "") > date(day))
  )
    add("expired", "address", "issued");
  if (address && form && form.destination !== address.destination)
    add("mismatch", "form", "destination");
  if (
    docket.procedure === "license" &&
    receipt &&
    receipt.fee !== String(active.fee)
  )
    add("fee", "receipt", "fee");
  if (
    docket.procedure === "license" &&
    affidavit &&
    affidavit.signature !== signature
  )
    add("signature", "affidavit", "signature");
  if (
    docket.procedure === "existence" &&
    active.medical &&
    affidavit &&
    affidavit.medical !== "Certificada"
  )
    add("missing", "affidavit", "medical");
  const vaccine = findPaper(docket, "vaccine")?.values;
  if (vaccine && vaccine.paw !== "Registrada") add("missing", "vaccine", "paw");
  if (
    vaccine &&
    ((vaccine.issued ?? "") < date(day - 90) ||
      (vaccine.issued ?? "") > date(day))
  )
    add("expired", "vaccine", "issued");
  if (day === auditDay) {
    for (const paper of docket.papers)
      if (paper.values.ink === "Negra") add("edition", paper.id, "ink");
  }
  return results;
}

export function expected(docket: Docket, findings: Finding[]): Decision {
  if (findings.some((finding) => finding.kind === "signature")) return "reject";
  if (findings.length) return "observe";
  return docket.transfer ? "refer" : "approve";
}

type Key = Pick<Finding, "paper" | "field">;
export const findingId = (finding: Finding) =>
  [finding.kind, finding.paper, finding.field ?? ""].join(":");
export const sameKey = (a: Key, b: Key) =>
  a.paper === b.paper && a.field === b.field;

function cleanPapers(docket: Docket, day: number, seed: number): Paper[] {
  const active = rules(day, seed);
  const id = String(56000000 + docket.face);
  const destination = "Jr. de los Sauces 18";
  const all: Record<DocumentId, Paper["values"]> = {
    identity: { name: docket.name, id, validUntil: date(day + 90) },
    form: { name: docket.name, id, edition: active.edition, destination },
    receipt: {
      fee: String(active.fee),
      operation: "OP-" + (1000 + docket.ticket),
    },
    address: {
      issued: date(day - 10),
      destination,
      registration: "Preinscripción",
    },
    vaccine: {
      animal: docket.source === "dog" ? "El Firmante" : "Mote",
      issued: date(day - 15),
      paw: "Registrada",
    },
    affidavit:
      docket.procedure === "existence"
        ? { signature: docket.name, medical: "Certificada" }
        : { signature, medical: "No aplica" },
  };
  if (day === auditDay) {
    const signed = (
      procedures[docket.procedure].documents as DocumentId[]
    ).includes("form")
      ? "form"
      : "affidavit";
    all[signed].ink = "Azul";
  }
  return procedures[docket.procedure].documents.map((id) => ({
    id,
    values: all[id],
  }));
}

function withDefect(
  docket: Docket,
  kind: Defect | undefined,
  day: number,
  seed: number,
): Docket {
  const papers = cleanPapers(docket, day, seed);
  const set = (paper: DocumentId, field: Field, value: string) => {
    const match = papers.find((item) => item.id === paper);
    if (match) match.values[field] = value;
  };
  switch (kind) {
    case "mismatch":
      set("form", "id", String(56030000 + docket.face));
      break;
    case "expired":
      if (docket.procedure === "move") set("address", "issued", date(day - 32));
      else set("identity", "validUntil", date(day - 1));
      break;
    case "signature":
      set("affidavit", "signature", "ARQ-074");
      break;
    case "edition":
      set("form", "edition", "3A");
      break;
    case "fee":
      set("receipt", "fee", String(rules(day, seed).fee - 4));
      break;
    case "missing":
      if (docket.source === "dog") set("vaccine", "paw", "Sin huella");
      else if (docket.recoverable && day >= 1)
        set("affidavit", "medical", "Sin constancia");
      else papers.pop();
      break;
  }
  return { ...docket, papers };
}

export function correct(
  docket: Docket,
  day: number,
  selected: Finding[],
  seed = 0,
): Docket {
  const papers = docket.papers.map(({ id, values }) => ({
    id,
    values: { ...values },
  }));
  for (const finding of selected) {
    const original = papers.find((paper) => paper.id === finding.paper);
    const clean = cleanPapers(docket, day, seed).find(
      (paper) => paper.id === finding.paper,
    );
    if (!clean) continue;
    if (original && finding.field) {
      const value = clean.values[finding.field];
      if (value === undefined) delete original.values[finding.field];
      else original.values[finding.field] = value;
    } else if (!original) papers.push(clean);
  }
  return { ...docket, papers };
}

const compatibleDefects: Record<Procedure, Defect[]> = {
  existence: ["expired", "missing"],
  license: ["mismatch", "edition", "fee", "signature", "missing"],
  move: ["mismatch", "edition", "expired", "missing"],
  pet: ["mismatch", "edition", "expired", "missing"],
};
export function schedule(
  seed: number,
  day: number,

  legacy?: Legacy,
  suspicion = 0,
): Docket[] {
  const make = (slot: number, procedure: Procedure): Docket => {
    const face = roll(seed, day * 37 + slot) % 30000;
    return {
      id: day + "-" + slot,
      name: generator.names[face % generator.names.length],
      procedure,
      source: "generated",
      ticket: 100 * (day + 1) + slot + 1,
      papers: [],
      color: generator.colors[face % generator.colors.length],
      face,
      speech: procedures[procedure].speech,
      recoverable: false,
      transfer: false,
      observations: 0,
    };
  };
  const audit = day === auditDay;
  const route: Procedure[] = audit
    ? [
        "existence",
        "license",
        "move",
        "pet",
        "license",
        "move",
        "license",
        "pet",
      ]
    : [...generator.routes[day]];
  if (day === 3) route[2] = "pet";
  const queue = route.map((procedure, slot) => {
    const options = compatibleDefects[procedure];
    const kind =
      slot === 6 || slot < 3 || (procedure === "pet" && day === 3)
        ? undefined
        : options[roll(seed, day * 17 + slot + 19) % options.length];
    const docket = make(slot, procedure);
    return withDefect(
      {
        ...docket,
        transfer: slot === 6,
      },
      kind,
      day,
      seed,
    );
  });
  let slot = 3;
  const eligible = Object.entries(authored).filter(([, citizen]) =>
    citizen.days.includes(day),
  );
  if (eligible.length) {
    const shift = roll(seed, 40 + day) % eligible.length;
    const ordered = [...eligible.slice(shift), ...eligible.slice(0, shift)];
    for (const [source, citizen] of ordered) {
      if (source === "chato") continue;
      queue[slot] = withDefect(
        {
          ...make(slot, citizen.procedure),
          ...citizen,
          source,
          face:
            roll(
              0,
              [...source].reduce(
                (sum, char) => sum * 31 + char.charCodeAt(0),
                0,
              ),
            ) % 30000,
          recoverable: ["eulalia", "twins", "dog"].includes(source),
        },
        citizen.defect,
        day,
        seed,
      );
      slot++;
    }
  }
  if (day === 3) {
    const chato = authored.chato;
    const first = 5;
    const batch = Array.from({ length: 6 }, (_, index) =>
      withDefect(
        {
          ...make(10 + index, "license"),
          source: "chato",
          name: chato.name,
          color: chato.color,
          face: 7632,
          speech: chato.speech + " Expediente " + (index + 1) + " de 6.",
        },
        index === 5 ? "signature" : undefined,
        day,
        seed,
      ),
    );
    queue.splice(first, 0, ...batch);
  }
  if (day === 1 && legacy) {
    const docket = make(2, "existence");
    const corrupt = legacy.result === "suspicion";
    queue[2] = withDefect(
      {
        ...docket,
        source: "legacy",
        name: legacy.name,
        bribe: corrupt ? "envelope" : undefined,
        speech:
          legacy.result === "passed"
            ? "La semana pasada trabajaba en esta ventanilla. Ahora vengo a comprobar mi constancia."
            : corrupt
              ? "Entre colegas, ya sabe cómo se arregla un expediente."
              : "Trabajé en su ventanilla. Me mandaron a hacer la cola desde el principio.",
      },
      corrupt ? "expired" : undefined,
      day,
      seed,
    );
  }
  // A reduced quota can be completed even on a day without Chato's batch.
  if (orderFor(seed, day) === "quota" && queue.length < weekTerms.quota / 2) {
    const extra: Procedure[] = ["existence", "move"];
    for (const [index, procedure] of extra.entries())
      queue.push(withDefect(make(20 + index, procedure), undefined, day, seed));
  }
  const primary: BribeId = (
    ["coffee", "bill", "envelope", "bill", "trap"] as const
  )[day];
  const regular =
    queue.find((docket) => docket.id === day + "-2" && !docket.bribe) ??
    queue[1];
  regular.bribe = primary;
  const ruben = queue.find((docket) => docket.source === "ruben");
  if (ruben) ruben.bribe = "bill";
  const nephew = queue.find((docket) => docket.source === "nephew");
  if (nephew) nephew.bribe = "envelope";
  if (
    suspicion >= weekTerms.halfReview &&
    suspicion < weekTerms.detention &&
    queue.filter((docket) => docket.bribe).length < 3
  ) {
    const inspector = queue.find(
      (docket, index) =>
        index > 3 && !docket.bribe && docket.source === "generated",
    );
    if (inspector) inspector.bribe = "trap";
  }
  if (audit) {
    // Two visible ink violations in otherwise valid cases make the new rule teachable.
    for (const slot of [1, 3]) {
      const docket = queue[slot];
      const signed = docket.papers.find((paper) => paper.values.ink);
      if (signed) signed.values.ink = "Negra";
    }
  }
  return queue;
}
