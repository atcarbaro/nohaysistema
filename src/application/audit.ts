import {
  auditDay,
  auditLimits,
  roll,
  weekTerms,
  type WeekNumber,
} from "../content/week";
import type { Decision } from "../domain/rules";

export const auditReasons = {
  irregularApproval: "Aprobó un expediente con errores",
  wrongfulRejection: "Rechazó un expediente en regla",
  wrongInk: "Selló con tinta negra el viernes",
} as const;
export type AuditFault = keyof typeof auditReasons;
export type Resolution = {
  day: number;
  ticket: number;
  name: string;
  decision: Decision;
  fault?: AuditFault;
};
type Review = {
  sample: number[];
  found: number;
  protected: number;
};
export type Audit = Review & {
  limit: number;
  status: "cleared" | "warning" | "dismissed";
  fine: number;
};

export function assessAudit(
  review: Review,
  week: WeekNumber,
  warned: boolean,
): Audit {
  const limit = auditLimits[week];
  const over = review.found - review.protected > limit;
  const status = !over ? "cleared" : warned ? "dismissed" : "warning";
  return {
    ...review,
    limit,
    status,
    fine: status === "warning" ? weekTerms.warningFine : 0,
  };
}

export function resolutionFault(
  day: number,
  decision: Decision,
  hasDefects: boolean,
  ink: "Azul" | "Negra",
): AuditFault | undefined {
  if (decision === "approve" && hasDefects) return "irregularApproval";
  if (decision === "reject" && !hasDefects) return "wrongfulRejection";
  if (day === auditDay && ink === "Negra") return "wrongInk";
}

export function reviewScope(suspicion: number) {
  if (suspicion >= weekTerms.fullReview)
    return { divisor: 1, label: "todos los expedientes" };
  if (suspicion >= weekTerms.halfReview)
    return { divisor: 2, label: "la mitad de los expedientes" };
  return { divisor: 4, label: "uno de cada cuatro expedientes" };
}

export function reviewWeek(
  seed: number,
  resolutions: Resolution[],
  suspicion: number,
  protection: number,
): Review {
  const count = Math.ceil(resolutions.length / reviewScope(suspicion).divisor);
  const sample = resolutions
    .map((_, index) => index)
    .sort((a, b) => roll(seed, 10000 + a) - roll(seed, 10000 + b))
    .slice(0, count)
    .sort((a, b) => a - b);
  const found = sample.filter((index) => resolutions[index].fault).length;
  return { sample, found, protected: Math.min(found, protection) };
}
