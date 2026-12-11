import { useEffect, useRef, useState, type ReactNode } from "react";
import { useGame } from "../application/store";
import { type Game } from "../application/game";
import { bulletinFor, days, documents, procedures } from "../content/campaign";
import { date, rules, signature } from "../domain/rules";
import { Desk, dayDate } from "./Desk";
import { Office } from "./Office";
import ruwalBadge from "../assets/ruwal.webp";
import { Archive, Progress, WeekChoice } from "./Week";
import { auditDay, auditLimits, auditRule, weekTerms } from "../content/week";

type Panel = "manual" | "settings" | "restart" | "archive";
const money = (amount: number) => `S/ ${amount}`;

import { auditReasons, reviewScope } from "../application/audit";

function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="modal-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="section-head">
        <h2 id="modal-title">{title}</h2>
        <button onClick={close}>Cerrar</button>
      </div>
      {children}
    </dialog>
  );
}

function Settings() {
  const settings = useGame((state) => state.settings);
  const configure = useGame((state) => state.configure);
  return (
    <div className="settings">
      <label>
        <input
          type="checkbox"
          checked={settings.untimed}
          onChange={(event) => configure({ untimed: event.target.checked })}
        />{" "}
        Jornada sin límite de tiempo
      </label>
      <label>
        <input
          type="checkbox"
          checked={settings.sound}
          onChange={(event) => configure({ sound: event.target.checked })}
        />{" "}
        Efectos de sonido
      </label>
      <label>
        <input
          type="checkbox"
          checked={settings.reducedMotion}
          onChange={(event) =>
            configure({ reducedMotion: event.target.checked })
          }
        />{" "}
        Reducir animaciones
      </label>
      <label>
        Tamaño de texto{" "}
        <select
          value={settings.scale}
          onChange={(event) => configure({ scale: Number(event.target.value) })}
        >
          <option value={1}>Normal</option>
          <option value={1.15}>Grande</option>
          <option value={1.3}>Muy grande</option>
        </select>
      </label>
    </div>
  );
}

function Manual({ day, seed }: { day: number; seed: number }) {
  const active = rules(day, seed);
  return (
    <div className="manual">
      <p>
        Fecha oficial · <strong>{date(day)}</strong>
      </p>
      {day === auditDay && <p className="new-rule">{auditRule}</p>}
      <details open>
        <summary>Reglas y aranceles vigentes</summary>
        <ul>
          <li>
            El nombre y DNI deben coincidir con la cédula. La cédula debe estar
            vigente al día de hoy.
          </li>
          <li>Solo se admite el formulario {active.edition}.</li>
          <li>
            La tasa de funcionamiento es de {money(active.fee)}. El archivo
            acredita la firma colegiada {signature}.
          </li>
          <li>
            El certificado domiciliario admite preinscripción. Debe coincidir
            con el domicilio nuevo y tener hasta {active.validDays} días de
            antigüedad.
          </li>
          <li>
            Constancia de existencia:{" "}
            {active.medical
              ? "la declaración requiere certificación médica."
              : "basta la declaración jurada y la presencia física."}
          </li>
          <li>
            Permisos para mascotas requieren huella registrada y vacunas de los
            últimos 90 días.
          </li>
          <li>
            Apruebe expedientes conformes de la ventanilla 07. Observe y anote
            cada defecto subsanable. Rechace una firma profesional sin
            acreditar. Derive a la ventanilla 04 cuando el expediente esté
            conforme y le corresponda a esa oficina.
          </li>
        </ul>
      </details>
      <details>
        <summary>Documentos por trámite</summary>
        {Object.values(procedures).map((procedure) => (
          <p key={procedure.title}>
            <strong>{procedure.title}</strong> ·{" "}
            {procedure.documents.map((id) => documents[id].title).join(", ")}.
          </p>
        ))}
      </details>
      <details>
        <summary>Archivo de circulares</summary>
        {days.slice(0, day + 1).flatMap((_, index) =>
          bulletinFor(index, seed).circulars.map((circular) => (
            <p
              key={circular.number}
              className={index === day ? "new-rule" : ""}
            >
              <b>
                N.º {circular.number}
                {index === day ? " · Hoy" : ""}
              </b>{" "}
              · {circular.text}
            </p>
          )),
        )}
        {day >= 4 && (
          <p>
            En caso de contradicción, prevalece la circular de número mayor.
          </p>
        )}
      </details>
    </div>
  );
}

function Bulletin({ game, onManual }: { game: Game; onManual: () => void }) {
  const dispatch = useGame((state) => state.dispatch);
  if (game.day === auditDay)
    return (
      <section className="sheet bulletin">
        <div className="eyebrow">Auditoría semanal</div>
        <h2>Sra. Tinta Azul</h2>
        <p className="new-rule">{auditRule}</p>
        <ul className="circulars">
          {bulletinFor(game.day, game.seed).circulars.map((item) => (
            <li key={item.number}>
              <b>N.º {item.number}</b> {item.text}
            </li>
          ))}
        </ul>
        <p>
          Con tu sospecha actual, la auditora revisaría{" "}
          {reviewScope(game.suspicion).label}. Esta semana se permiten hasta{" "}
          {auditLimits[game.week]} faltas sin cubrir.
          {game.warned
            ? " Si vuelves a superar el límite, te despiden."
            : " Si superas el límite, recibirás una amonestación y un descuento de " +
              money(weekTerms.warningFine) +
              "."}
        </p>
        <div className="actions">
          <button
            className="primary"
            onClick={() => dispatch({ type: "OpenCounter" })}
          >
            Iniciar auditoría
          </button>
          <button onClick={onManual}>Consultar manual</button>
        </div>
      </section>
    );
  const bulletin = bulletinFor(game.day, game.seed);
  return (
    <section className="sheet bulletin">
      <div className="eyebrow">Mesa de Partes · {dayDate(game.day)}</div>
      <h2>{bulletin.headline}</h2>
      <p>{bulletin.briefing}</p>
      <ul className="circulars">
        {bulletin.circulars.map((item) => (
          <li key={item.number}>
            <b>N.º {item.number}</b> {item.text}
          </li>
        ))}
      </ul>
      {game.day === 0 && (
        <p>
          Compare los datos, consulte el manual y selle cada expediente. Si lo
          devuelve para subsanar, anote los defectos en la hoja de
          observaciones.
        </p>
      )}
      <div className="actions">
        <button
          className="primary"
          onClick={() => dispatch({ type: "OpenCounter" })}
        >
          Abrir ventanilla
        </button>
        <button onClick={onManual}>Consultar manual</button>
      </div>
    </section>
  );
}

function WorkReport({ game }: { game: Game }) {
  const dispatch = useGame((state) => state.dispatch);
  const event = useGame((state) => state.event);
  const { report } = game;
  const delta = game.suspicion - report.suspicionStart;
  const audit = game.day === auditDay && game.result !== "suspicion";
  const review = game.audit;
  const observed =
    review?.sample.flatMap((index) => {
      const resolution = game.resolutions[index];
      return resolution?.fault
        ? [{ index, resolution, reason: auditReasons[resolution.fault] }]
        : [];
    }) ?? [];
  const failed = game.result && game.result !== "passed";
  return (
    <section className="sheet work-report">
      <div className="eyebrow">
        {audit
          ? "Viernes · Auditoría"
          : "Parte de cierre · Jornada " + (game.day + 1)}
      </div>
      <h2>{audit ? "Resultado de la auditoría" : "Informe de jornada"}</h2>
      {audit && (
        <p className="new-rule">
          {review?.status === "warning"
            ? "Auditoría con amonestación"
            : game.result === "passed"
              ? "Auditoría aprobada"
              : "Auditoría desaprobada"}
          {review && (
            <>
              {" "}
              · Revisó {review.sample.length} de {game.resolutions.length}{" "}
              expedientes · {review.found} faltas encontradas,{" "}
              {review.protected} cubiertas y {review.found - review.protected}{" "}
              computables.
            </>
          )}
        </p>
      )}
      {review?.status === "warning" && (
        <aside className="audit-memo" aria-label="Memorándum de Benavides">
          <span className="eyebrow">Lic. Benavides · Jefatura</span>
          <h3>Memorándum de amonestación</h3>
          <p>
            Superaste el límite de {review.limit} faltas. Se descontaron{" "}
            <strong>{money(review.fine)}</strong>.
          </p>
          <p>Un segundo exceso en la misma carrera termina en despido.</p>
        </aside>
      )}
      {audit && review && game.resolutionLogPartial && (
        <p>
          La revisión incluye los expedientes registrados desde la
          actualización.
        </p>
      )}
      {observed.length > 0 && (
        <details>
          <summary>Faltas encontradas por la auditora</summary>
          <ul>
            {observed.map(({ index, resolution, reason }) => (
              <li key={index}>
                Jornada {resolution.day + 1} · Turno {resolution.ticket} ·{" "}
                {resolution.name}. {reason}.
              </li>
            ))}
          </ul>
        </details>
      )}
      {game.result === "suspicion" && (
        <p className="warning">
          Control Interno te detuvo al llegar a 100 de sospecha.
        </p>
      )}
      {event?.type === "Closed" && event.timed && (
        <p>Son las 17:00. La ventanilla cerró.</p>
      )}
      <dl className="ledger">
        {report.salary > 0 && (
          <div>
            <dt>Sueldo por desempeño</dt>
            <dd>{money(report.salary)}</dd>
          </div>
        )}
        <div>
          <dt>Expedientes correctos</dt>
          <dd>{report.correct}</dd>
        </div>
        <div>
          <dt>Faltas</dt>
          <dd>{report.mistakes}</dd>
        </div>
        <div>
          <dt>Puntaje de la jornada</dt>
          <dd>{report.score}</dd>
        </div>
        <div>
          <dt>Orden de Benavides</dt>
          <dd>
            {report.orderMet ? "Cumplida" : "Incumplida"}
            {report.fines ? " · −" + money(report.fines) : ""}
          </dd>
        </div>
        <div>
          <dt>Protección acumulada</dt>
          <dd>{game.protection} faltas</dd>
        </div>
        <div>
          <dt>Neto de la jornada</dt>
          <dd>{money(report.wage - (review?.fine ?? 0))}</dd>
        </div>
        <div>
          <dt>Sospecha</dt>
          <dd>
            {game.suspicion}/100 ({delta > 0 ? "+" : ""}
            {delta})
          </dd>
        </div>
      </dl>
      {report.complaint && (
        <p className="warning">
          Un ciudadano denunció que cobraste el soborno y rechazaste el trámite.
        </p>
      )}
      <button
        className="primary"
        onClick={() => dispatch({ type: "ReadReport" })}
      >
        {failed ? "Ir al Archivo" : "Elegir carta"}
      </button>
    </section>
  );
}

function Household({ game }: { game: Game }) {
  const dispatch = useGame((state) => state.dispatch);
  const canPay = game.balance >= weekTerms.rent;
  return (
    <section className="sheet">
      <div className="eyebrow">Domingo</div>
      <h2>El alquiler</h2>
      <p>
        El casero toca la puerta. Hay que pagar{" "}
        <strong>{money(weekTerms.rent)}</strong>.
      </p>
      <p>
        Saldo disponible · <strong>{money(game.balance)}</strong>
      </p>
      {!canPay && (
        <p className="warning">
          El saldo no alcanza. El casero ya dejó el aviso de desalojo.
        </p>
      )}
      <button
        className="primary"
        onClick={() => dispatch({ type: "SettleRent" })}
      >
        {canPay ? "Pagar el alquiler" : "Ir al Archivo"}
      </button>
    </section>
  );
}

export function App() {
  const { game, settings, playing, saveFailed, begin, resume, menu } =
    useGame();
  const [panel, setPanel] = useState<Panel>();
  const settingsButton = useRef<HTMLButtonElement>(null);
  return (
    <div
      className="shell"
      style={{ fontSize: `${settings.scale}rem` }}
      data-reduced-motion={settings.reducedMotion}
    >
      <header className="masthead">
        <div className="brand">
          <span className="seal" aria-hidden="true">
            <span className="seal-file">
              <span className="seal-check" />
            </span>
          </span>
          <span>
            Dirección Nacional de
            <br />
            <b>Trámites y Conformidades</b>
          </span>
        </div>
        <div className="actions">
          {playing && game && (
            <>
              <span className="day-tag">
                {game.day === auditDay
                  ? "Auditoría"
                  : "Jornada " + (game.day + 1) + " / 5"}
              </span>
              <button onClick={menu}>Menú</button>
            </>
          )}
          <button ref={settingsButton} onClick={() => setPanel("settings")}>
            Ajustes
          </button>
        </div>
      </header>
      {saveFailed && (
        <p className="save-error" role="alert">
          El guardado local no está disponible. Puede jugar en esta sesión.
        </p>
      )}
      <main data-view={playing && game ? "game" : "title"}>
        <Office />
        {!playing || !game ? (
          <section className="title-screen">
            <img
              className="title-badge"
              src={ruwalBadge}
              alt="Ruwal"
              width={192}
              height={192}
            />
            <h1>
              Vuelve <span>Mañana</span>
            </h1>
            <p>Cinco jornadas, una auditoría y otra oportunidad.</p>
            <div className="actions">
              {game && (
                <button className="primary" onClick={resume}>
                  Continuar partida
                </button>
              )}
              <button
                className={game ? "" : "primary"}
                onClick={() => (game ? setPanel("restart") : begin())}
              >
                Nueva partida
              </button>
              <button onClick={() => setPanel("archive")}>
                Archivo y legajo
              </button>
            </div>
          </section>
        ) : (
          <div className="gameplay">
            <Progress game={game} />
            {game.phase === "bulletin" && (
              <Bulletin game={game} onManual={() => setPanel("manual")} />
            )}
            {game.phase === "counter" && (
              <Desk
                key={game.current?.docket.id ?? "empty"}
                game={game}
                onManual={() => setPanel("manual")}
              />
            )}
            {game.phase === "report" && <WorkReport game={game} />}
            {game.phase === "household" && <Household game={game} />}
            {(game.phase === "improvement" || game.phase === "saturday") && (
              <WeekChoice key={game.day + game.phase} game={game} />
            )}
            {game.phase === "ending" && (
              <section className="sheet archive-sheet">
                <Archive game={game} begin={begin} />
              </section>
            )}
          </div>
        )}
      </main>
      {panel && (
        <Modal
          title={
            panel === "manual"
              ? "Manual de ventanilla"
              : panel === "settings"
                ? "Ajustes"
                : panel === "archive"
                  ? "Archivo y legajo"
                  : "Nueva partida"
          }
          close={() => setPanel(undefined)}
        >
          {panel === "manual" && (
            <Manual day={game?.day ?? 0} seed={game?.seed ?? 0} />
          )}
          {panel === "settings" && (
            <>
              <Settings />
              <button
                onClick={() => {
                  setPanel(undefined);
                  requestAnimationFrame(() =>
                    document.dispatchEvent(
                      new CustomEvent("vm:show-intro", {
                        detail: settingsButton.current,
                      }),
                    ),
                  );
                }}
              >
                Ver introducción
              </button>
            </>
          )}
          {panel === "archive" && <Archive />}
          {panel === "restart" && (
            <>
              <p>La partida nueva reemplazará el guardado actual.</p>
              <button
                className="primary"
                onClick={() => {
                  setPanel(undefined);
                  begin();
                }}
              >
                Reemplazar partida
              </button>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
