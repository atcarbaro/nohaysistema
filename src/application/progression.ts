import {
  auditDay,
  isUnlocked,
  roll,
  upgradeIds,
  upgrades,
  weekTerms,
  type UpgradeId,
} from "../content/week";
import type { Game } from "./game";

export const has = (game: Game, id: UpgradeId) => game.build.includes(id);
export function offers(game: Game, draw = game.draw) {
  const available = upgradeIds
    .filter((id) => !has(game, id) && isUnlocked(id, game.unlocked))
    .sort(
      (a, b) =>
        roll(game.seed, game.day * 71 + draw * 31 + upgradeIds.indexOf(a)) -
        roll(game.seed, game.day * 71 + draw * 31 + upgradeIds.indexOf(b)),
    );
  const leading = available.filter(
    (id, index) =>
      available.findIndex(
        (key) => upgrades[key].family === upgrades[id].family,
      ) === index,
  );
  return [...leading, ...available.filter((id) => !leading.includes(id))].slice(
    0,
    3,
  );
}
export function shiftLimit(game: Game) {
  return (
    (game.day === auditDay ? weekTerms.auditSeconds : weekTerms.seconds) +
    (has(game, "coffee") ? 60 : 0)
  );
}
export function multiplier(streak: number, batch: number) {
  return (
    [1, 1.5, 2, 3, 5][Math.min(4, Math.floor(streak / 3))] + Number(batch >= 3)
  );
}
export function quota(game: Game) {
  return weekTerms.quota / (has(game, "quota") ? 2 : 1);
}

export function rerollDraw(game: Game) {
  const previous = offers(game);
  for (let draw = game.draw + 1; draw <= game.draw + 12; draw++) {
    if (offers(game, draw).some((id) => !previous.includes(id))) return draw;
  }
}

export const archiveReward = (game: Game) =>
  1 + Math.floor(game.day / 2) + Math.floor(game.score / 150);
