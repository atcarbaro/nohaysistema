import { useState } from "react";
import { orderComplete, type Game } from "../application/game";
import {
  archiveReward,
  has,
  multiplier,
  offers,
  quota,
  rerollDraw,
} from "../application/progression";
import { useGame } from "../application/store";
import { authored } from "../content/campaign";
import {
  families,
  historicalResults,
  orders,
  results,
  unlockIds,
  unlocks,
  upgrades,
  weekTerms,
  type UpgradeId,
} from "../content/week";

export function Progress({ game }: { game: Game }) {
  return (
    <div className="run-progress" aria-label="Estado de la carrera">
      <span className="run-cash">
        Saldo <b>S/ {game.balance}</b>
      </span>
      <span
        className="suspicion"
        data-high={game.suspicion >= weekTerms.fullReview}
      >
        <span className="suspicion-stack" aria-hidden="true">
          {Array.from(
            { length: Math.ceil(game.suspicion / 20) + 1 },
            (_, index) => (
              <i key={index} />
            ),
          )}
        </span>
        Sospecha <b>{game.suspicion}/100</b>
      </span>
      <span>
        <b>{game.score}</b> puntos
      </span>
      <span className="run-streak">
        <b>{game.streak}</b> en racha · ×{multiplier(game.streak, game.batch)}
      </span>
    </div>
  );
}

export function BossOrder({ game }: { game: Game }) {
  const dispatch = useGame((state) => state.dispatch);
  const order = orders[game.order];
  const waived = order.protection * (has(game, "trust") ? 2 : 1);
  const reward = waived
    ? waived + (waived === 1 ? " falta cubierta" : " faltas cubiertas")
    : "+S/ " + order.pay;
  const penalty = order.fine
    ? "−S/ " + order.fine
    : order.heat
      ? "+" + order.heat + " de sospecha"
      : "Sin multa";
  return (
    <section className="boss-order" aria-label="Orden de Benavides">
      <div>
        <span className="eyebrow">Lic. Benavides</span>
        <strong>«{order.title}»</strong>
      </div>
      <div>
        <p>
          {order.detail}{" "}
          {game.order === "quota" ? (
            <b>
              {game.report.served}/{quota(game)} entregados.
            </b>
          ) : (
            game.order !== "freeze" && <b>Turno {game.target}.</b>
          )}
        </p>
        <p className="order-stakes">
          {game.orderBroken
            ? "Orden incumplida"
            : orderComplete(game)
              ? "Cumplida por ahora"
              : "Si cumples · " +
                reward +
                " / Si incumples · " +
                (has(game, "photos") ? "Sin sanción por la carta" : penalty)}
        </p>
      </div>
      {has(game, "cover") &&
        !game.erased &&
        !!game.lastBribeHeat &&
        !!game.suspicion && (
          <button onClick={() => dispatch({ type: "EraseBribe" })}>
            Borrar último soborno
          </button>
        )}
    </section>
  );
}

function Card({
  id,
  price,
  disabled,
  onClick,
}: {
  id: UpgradeId;
  price?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  const entry = upgrades[id];
  return (
    <button
      className="choice-card"
      data-family={entry.family}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="eyebrow">{families[entry.family]}</span>
      <strong>{entry.title}</strong>
      <span>{entry.detail}</span>
      {price && <b>{price}</b>}
    </button>
  );
}

export function WeekChoice({ game }: { game: Game }) {
  const dispatch = useGame((state) => state.dispatch);
  const [replace, setReplace] = useState<UpgradeId>();
  const saturday = game.phase === "saturday";
  const options = offers(game, game.draw + (saturday ? 101 : 0));
  const full = game.build.length >= weekTerms.cardLimit;
  return (
    <section className="sheet card-selection">
      <div className="eyebrow">
        {saturday
          ? "Sábado · Alquiler pendiente S/ " + weekTerms.rent
          : "Parte de cierre"}
      </div>
      <h2>{saturday ? "Una carta extra" : "Elige una carta"}</h2>
      {saturday && <p>Saldo S/ {game.balance} · La compra es opcional.</p>}
      {full && (
        <label>
          Descarta una carta{" "}
          <select
            value={replace ?? ""}
            onChange={(event) => setReplace(event.target.value as UpgradeId)}
          >
            <option value="">Elegir carta</option>
            {game.build.map((id) => (
              <option key={id} value={id}>
                {upgrades[id].title}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="choices">
        {options.map((id) => (
          <Card
            key={id}
            id={id}
            price={saturday ? "S/ " + weekTerms.extraCard : undefined}
            disabled={
              (full && !replace) ||
              (saturday && game.balance < weekTerms.extraCard)
            }
            onClick={() => dispatch({ type: "ChooseUpgrade", id, replace })}
          />
        ))}
      </div>
      <div className="actions">
        {saturday ? (
          <button onClick={() => dispatch({ type: "SkipSaturday" })}>
            Ir al domingo
          </button>
        ) : (
          <button
            disabled={
              game.balance < weekTerms.reroll || rerollDraw(game) === undefined
            }
            onClick={() => dispatch({ type: "Reroll" })}
          >
            Ver otras cartas · S/ {weekTerms.reroll}
          </button>
        )}
      </div>
      {game.build.length > 0 && (
        <p>
          Tus cartas ({game.build.length}/{weekTerms.cardLimit}) ·{" "}
          {game.build.map((id) => upgrades[id].title).join(", ")}.
        </p>
      )}
    </section>
  );
}

export function Archive({ game, begin }: { game?: Game; begin?: () => void }) {
  const profile = useGame((state) => state.profile);
  const unlock = useGame((state) => state.unlock);
  const menu = useGame((state) => state.menu);
  const latest = new Map(
    game?.outcome.map((entry) => [entry.name, entry.decision]),
  );
  const citizens = Object.values(authored).filter((citizen) =>
    latest.has(citizen.name),
  );
  const activeResult = game?.result;
  return (
    <div className="permanent-archive">
      {game && activeResult && (
        <section>
          <div className="eyebrow">{game.name}</div>
          <h2 className={activeResult === "passed" ? undefined : "loss"}>
            {activeResult === "passed"
              ? game.warned
                ? "Semana completada con amonestación"
                : "Semana aprobada"
              : "VUELVA MAÑANA"}
          </h2>
          <p>
            {activeResult === "passed" && game.warned
              ? "Alquiler pagado"
              : results[activeResult]}{" "}
            · {game.score} puntos · Mejor racha {game.best}.
          </p>
          <p>
            Ganaste <b>{archiveReward(game)}</b> expedientes de archivo.
          </p>
          {citizens.length > 0 && (
            <details>
              <summary>Qué pasó con los ciudadanos</summary>
              <ul>
                {citizens.map((citizen) => (
                  <li key={citizen.name}>
                    {
                      citizen.aftermath[
                        latest.get(citizen.name) === "approve"
                          ? "approved"
                          : "pending"
                      ]
                    }
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}
      <section>
        <h3>Desbloqueos del Archivo</h3>
        <p>
          Expedientes disponibles · <b>{profile.files}</b>
        </p>
        <div className="choices">
          {unlockIds.map((id) => (
            <Card
              key={id}
              id={id}
              disabled={
                profile.unlocked.includes(id) || profile.files < unlocks[id]
              }
              price={
                profile.unlocked.includes(id)
                  ? "En la rotación"
                  : unlocks[id] + " exp."
              }
              onClick={() => unlock(id)}
            />
          ))}
        </div>
      </section>
      <section>
        <h3>Legajo</h3>
        {profile.ledger.length === 0 ? (
          <p>El legajo se abre cuando termina tu primera semana.</p>
        ) : (
          <ol className="legacies">
            {profile.ledger.map((entry, index) => (
              <li key={entry.seed + "-" + index}>
                <b>{entry.name}</b> · {historicalResults[entry.result]} ·{" "}
                {entry.score} puntos
                {entry.build.length > 0 && (
                  <small>
                    {entry.build.map((id) => upgrades[id].title).join(", ")}
                  </small>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
      {begin && (
        <div className="actions">
          <button className="primary" onClick={begin}>
            Intentar otra semana
          </button>
          <button onClick={menu}>Volver al menú</button>
        </div>
      )}
    </div>
  );
}
