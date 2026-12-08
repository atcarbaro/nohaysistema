export const workdays = 5;
export const auditDay = workdays - 1;
export const auditLimits = { 1: 6, 2: 5, 3: 4, 4: 3 } as const;
export type WeekNumber = keyof typeof auditLimits;
export const weekTerms = {
  seconds: 240,
  auditSeconds: 240,
  warningFine: 50,
  halfReview: 31,
  fullReview: 61,
  detention: 100,
  protectionCooling: 3,
  rent: 200,
  salaryMin: 40,
  salaryMax: 70,
  quota: 20,
  cardLimit: 6,
  reroll: 10,
  extraCard: 50,
} as const;

export function roll(seed: number, salt: number) {
  let value = (seed + Math.imul(salt, 0x9e3779b9)) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x21f0aaad);
  value = Math.imul(value ^ (value >>> 15), 0x735a2d97);
  return (value ^ (value >>> 15)) >>> 0;
}

export const bribes = {
  coffee: {
    title: "Para el cafecito",
    text: "Deja una moneda junto a la cédula.",
    tender: [{ kind: "coin", value: 5 }],
    suspicion: 1,
    hidden: false,
  },
  bill: {
    title: "Billete escondido",
    text: "Hay un billete doblado entre los papeles.",
    tender: [{ kind: "note", value: 20 }],
    suspicion: 3,
    hidden: true,
  },
  envelope: {
    title: "Sobre grueso",
    text: "Desliza un sobre por debajo del vidrio.",
    tender: [
      { kind: "note", value: 100 },
      { kind: "note", value: 100 },
    ],
    suspicion: 6,
    hidden: false,
  },
  trap: {
    title: "Sobre grueso",
    text: "Deja el sobre a plena vista y pregunta si la impresora deja constancia.",
    tender: [{ kind: "note", value: 100 }],
    suspicion: 15,
    hidden: false,
  },
} as const;
export type BribeId = keyof typeof bribes;
export const bribeCash = (id: BribeId) =>
  bribes[id].tender.reduce((total, piece) => total + piece.value, 0);

export const orders = {
  recommend: {
    title: "Es mi recomendado",
    detail:
      "Aprueba el turno indicado sin registrar discrepancias ni interrogar.",
    protection: 1,
    pay: 0,
    fine: 20,
    heat: 0,
  },
  freeze: {
    title: "Hoy no se aprueba nada de Licencias",
    detail: "Rechaza toda licencia que llegue a tu mesa. Atiende al menos una.",
    protection: 0,
    pay: 10,
    fine: 0,
    heat: 3,
  },
  quota: {
    title: "Meta del día",
    detail: "Entrega la cantidad de expedientes que pide Benavides.",
    protection: 0,
    pay: 50,
    fine: 10,
    heat: 0,
  },
  backdate: {
    title: "Ponle fecha de ayer",
    detail: "Antedata el sello del turno indicado antes de entregarlo.",
    protection: 0,
    pay: 20,
    fine: 0,
    heat: 0,
  },
  lose: {
    title: "Pierde este expediente",
    detail:
      "Manda a la papelera el turno indicado. Puedes atenderlo y desobedecer.",
    protection: 1,
    pay: 0,
    fine: 20,
    heat: 0,
  },
} as const;
export type OrderId = keyof typeof orders;
export const orderIds = Object.keys(orders) as OrderId[];
export function orderFor(seed: number, day: number) {
  return [...orderIds].sort(
    (a, b) =>
      roll(seed, 700 + orderIds.indexOf(a)) -
      roll(seed, 700 + orderIds.indexOf(b)),
  )[day];
}

export const upgrades = {
  notary: {
    title: "Ojo de notario",
    family: "blue",
    detail: "Marca las firmas falsas cuando llegan a tu mesa.",
  },
  coffee: {
    title: "Café cargado",
    family: "blue",
    detail: "Añade un minuto a la jornada.",
  },
  quick: {
    title: "Mano rápida",
    family: "blue",
    detail: "Sellar ahorra dos segundos de manipulación.",
  },
  union: {
    title: "Sindicalizado",
    family: "blue",
    detail: "Cubre la primera falta de la semana.",
  },
  small: {
    title: "Para el cafecito",
    family: "red",
    detail: "Aceptar sobornos en monedas de hasta S/ 5 no suma sospecha.",
  },
  pocket: {
    title: "Bolsillo profundo",
    family: "red",
    detail: "Los sobornos pagan 50 % más y generan 25 % más de sospecha.",
  },
  cover: {
    title: "Cara de yo no fui",
    family: "red",
    detail:
      "Una vez en la semana, borra del registro la última entrada de soborno que siga vigente.",
  },
  tariff: {
    title: "Tarifario",
    family: "red",
    detail:
      "Cobras S/ 2 por cada expediente entregado y sumas 2 de sospecha al cierre si cobraste.",
  },
  trust: {
    title: "Hombre de confianza",
    family: "yellow",
    detail: "Duplica la protección que te da Benavides por cumplir una orden.",
  },
  quota: {
    title: "Lame botas",
    family: "yellow",
    detail: "Benavides te exige la mitad de expedientes cuando fija una meta.",
  },
  lost: {
    title: "Expediente perdido",
    family: "yellow",
    detail:
      "Una vez al día puedes mandar un expediente a la papelera sin que cuente como falta.",
  },
  photos: {
    title: "Tengo fotos del jefe",
    family: "yellow",
    detail:
      "Incumplir una orden ya no te cuesta sueldo ni sospecha. Benavides sabe por qué.",
  },
} as const;
export type UpgradeId = keyof typeof upgrades;
export const upgradeIds = Object.keys(upgrades) as UpgradeId[];
export const families = {
  blue: "Honesta",
  red: "Corrupta",
  yellow: "De jefe",
} as const;

export const unlocks = {
  notary: 1,
  pocket: 1,
  union: 2,
  cover: 1,
  photos: 2,
} satisfies Partial<Record<UpgradeId, number>>;
export type UnlockId = keyof typeof unlocks;
export const unlockIds = Object.keys(unlocks) as UnlockId[];
export const isUnlocked = (id: UpgradeId, unlocked: readonly UnlockId[]) =>
  !unlockIds.includes(id as UnlockId) || unlocked.includes(id as UnlockId);

export const results = {
  passed: "Semana aprobada",
  audit: "Despido en la auditoría",
  suspicion: "Detención por sospecha crítica",
  eviction: "Desalojo",
} as const;
export type Result = keyof typeof results;
export const historicalResults = {
  ...results,
  stress: "Colapso por estrés",
  performance: "Despido por desempeño",
} as const;
export type Legacy = {
  seed: number;
  name: string;
  result: keyof typeof historicalResults;
  score: number;
  build: UpgradeId[];
};
export type Profile = { files: number; unlocked: UnlockId[]; ledger: Legacy[] };
export const emptyProfile: Profile = { files: 0, unlocked: [], ledger: [] };
export const auditRule =
  "Solo se admite tinta azul en las firmas y en cualquier sello de resolución. Observa los documentos firmados con tinta negra.";
