import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { useGame } from "../application/store";
import type { Evidence, Game } from "../application/game";
import {
  defects,
  documentIds,
  documents,
  procedures,
  type Defect,
  type DocumentId,
  type Field,
} from "../content/campaign";
import { date, sameKey, type Decision } from "../domain/rules";
import { locale } from "../infrastructure/locale";
import { has } from "../application/progression";
import { auditDay, bribeCash, bribes } from "../content/week";
import { BossOrder } from "./Week";

export const decisions = ["approve", "observe", "reject", "refer"] as const;
const defectsByPaper: Record<DocumentId, Partial<Record<Field, Defect>>> = {
  identity: { validUntil: "expired" },
  form: {
    name: "mismatch",
    id: "mismatch",
    destination: "mismatch",
    edition: "edition",
    ink: "edition",
  },
  receipt: { fee: "fee" },
  address: { issued: "expired" },
  affidavit: { signature: "signature", medical: "missing", ink: "edition" },
  vaccine: { issued: "expired", paw: "missing", ink: "edition" },
};
const allFields = (id: DocumentId): readonly Field[] => documents[id].fields;
type Position = { x: number; y: number; z: number; rotation: number };
const paperInset = 14;
const paperWidth = 225;
const paperGap = 20;
const paperColumnStep = paperWidth + paperGap;
const paperRowStep = 235;
type Drag = {
  id: DocumentId;
  pointer: number;
  x: number;
  y: number;
  start: Position;
};

export function Desk({ game, onManual }: { game: Game; onManual: () => void }) {
  const dispatch = useGame((s) => s.dispatch);
  const event = useGame((s) => s.event);
  const current = game.current;
  const docket = current?.docket;
  const caseId = docket?.id ?? "";
  const [compare, setCompare] = useState(false);
  const [first, setFirst] = useState<Evidence>();
  const [reasons, setReasons] = useState<string[]>([]);
  const [positions, setPositions] = useState<
    Partial<Record<DocumentId, Position>>
  >({});
  const board = useRef<HTMLDivElement>(null);
  const [boardWidth, setBoardWidth] = useState(680);
  useLayoutEffect(() => {
    if (!board.current) return;
    const element = board.current;
    setBoardWidth(element.clientWidth);
    const observer = new ResizeObserver(() =>
      setBoardWidth(element.clientWidth),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const drag = useRef<Drag | undefined>(undefined);
  const depth = useRef(5);
  const questions =
    current?.marked.filter((key) => !current.questioned.includes(key)) ?? [];
  const currentStamp = current?.stamp;
  const stamp = (decision: Decision) =>
    dispatch({ type: "ApplyStamp", caseId, decision });

  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        document.querySelector("dialog[open]")
      )
        return;
      const interactive =
        event.target instanceof HTMLElement &&
        event.target.closest(
          "button, input, select, textarea, a, summary, [tabindex]",
        );
      if (event.key === "Enter" && !interactive && !caseId)
        dispatch({ type: "CallNextCitizen" });
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, select, textarea, [contenteditable]")
      )
        return;
      if (event.key.toLowerCase() === "m") onManual();
      if (!caseId) return;
      if (event.code === "Space" && !interactive) {
        event.preventDefault();
        setCompare((active) => !active);
        setFirst(undefined);
      }
      const index = Number(event.key) - 1;
      if (decisions[index])
        dispatch({ type: "ApplyStamp", caseId, decision: decisions[index] });
      if (event.key.toLowerCase() === "q" && questions[0])
        dispatch({ type: "Question", caseId, finding: questions[0] });
    };
    window.addEventListener("keydown", keyDown);
    return () => window.removeEventListener("keydown", keyDown);
  }, [caseId, dispatch, onManual, questions]);

  const feedback =
    event?.type === "Notice"
      ? event.text
      : event?.type === "Evidence"
        ? event.valid
          ? "Discrepancia registrada. Puede hacer una pregunta."
          : "Sin discrepancia comprobada en esa selección."
        : event?.type === "IncompatibleFields"
          ? "Estos campos no se pueden cotejar. Elija dos campos equivalentes, como DNI con DNI."
          : event?.type === "MatchingFields"
            ? "Los campos coinciden."
            : event?.type === "Dialogue"
              ? event.answer
              : event?.type === "Decision"
                ? event.correct
                  ? "Expediente registrado."
                  : event.fault
                    ? "La impresora emitió un aviso de falta."
                    : "La resolución no coincidió con el trámite. Se cortó la racha."
                : event?.type === "Bribe"
                  ? {
                      accept: "Guardaste el dinero.",
                      return: "El ciudadano recoge el dinero.",
                      report: "La jefatura recibió su denuncia.",
                    }[event.choice]
                  : "";

  const paperColumns = Math.max(
    1,
    Math.min(
      3,
      Math.floor((boardWidth - 2 * paperInset + paperGap) / paperColumnStep),
    ),
  );
  const paperRows = Math.ceil((docket?.papers.length ?? 0) / paperColumns);
  const defaultPosition = (index: number): Position => ({
    x: paperInset + (index % paperColumns) * paperColumnStep,
    y: paperInset + Math.floor(index / paperColumns) * paperRowStep,
    z: index,
    rotation: 0,
  });
  function beginDrag(
    event: PointerEvent<HTMLButtonElement>,
    id: DocumentId,
    start: Position,
  ) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const position = { ...start, z: ++depth.current };
    drag.current = {
      id,
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      start: position,
    };
    setPositions((current) => ({ ...current, [id]: position }));
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    const item = drag.current;
    if (!item || item.pointer !== event.pointerId || !board.current) return;
    const card = event.currentTarget.closest("article");
    const x = Math.max(
      4,
      Math.min(
        board.current.clientWidth - (card?.offsetWidth ?? 225) - 4,
        item.start.x + event.clientX - item.x,
      ),
    );
    const y = Math.max(
      4,
      Math.min(
        board.current.clientHeight - (card?.offsetHeight ?? 145) - 4,
        item.start.y + event.clientY - item.y,
      ),
    );
    if (
      Math.abs(event.clientX - item.x) + Math.abs(event.clientY - item.y) >
      16
    )
      if (docket?.bribe && !current?.revealed)
        dispatch({ type: "RevealBribe", caseId });
    setPositions((current) => ({
      ...current,
      [item.id]: { ...item.start, x, y },
    }));
  }
  function select(evidence: Evidence) {
    if (!compare) {
      dispatch({ type: "Inspect", caseId, evidence: [evidence] });
      return;
    }
    if (!first || sameKey(first, evidence)) {
      setFirst(first ? undefined : evidence);
      return;
    }
    dispatch({ type: "Inspect", caseId, evidence: [first, evidence] });
    setFirst(undefined);
  }

  return (
    <section className="desk" aria-label="Escritorio">
      <BossOrder game={game} />
      {game.day === auditDay && (
        <div className="desk-tools">
          <strong>Tampón de auditoría</strong>
          {(["Negra", "Azul"] as const).map((ink) => (
            <button
              key={ink}
              aria-pressed={game.ink === ink}
              onClick={() => dispatch({ type: "SetInk", ink })}
            >
              Tinta {ink.toLowerCase()}
            </button>
          ))}
        </div>
      )}
      <div className="desk-bar">
        <div>
          <span className="eyebrow">Mesa de partes</span>
          <h2>
            {docket ? procedures[docket.procedure].title : "Ventanilla abierta"}
          </h2>
        </div>
        <div className="actions">
          <button onClick={onManual}>
            Manual <kbd>M</kbd>
          </button>
          {docket && (
            <button
              aria-pressed={compare}
              onClick={() => {
                setCompare(!compare);
                setFirst(undefined);
              }}
            >
              Cotejar <kbd>Espacio</kbd>
            </button>
          )}
        </div>
      </div>
      {!docket ? (
        <div className="empty-desk">
          <p role="status">
            {feedback ||
              (game.queue.length
                ? "Los ciudadanos esperan en el pasillo."
                : "Se atendió el último turno.")}
          </p>
          <div className="actions">
            {game.queue.length > 0 && (
              <button
                className="primary"
                onClick={() => dispatch({ type: "CallNextCitizen" })}
              >
                Llamar siguiente <kbd>Enter</kbd>
              </button>
            )}
            <CloseButton game={game} />
          </div>
        </div>
      ) : (
        <div className="desk-grid">
          <div>
            <p className="instruction">
              {compare
                ? first
                  ? "Elija el segundo campo."
                  : "Elija dos campos equivalentes."
                : "Arrastre los encabezados. Pulse un campo para verificarlo contra el manual."}
            </p>
            <div
              className="board"
              ref={board}
              style={{
                minHeight:
                  paperColumns === 1 || paperRows > 2
                    ? paperRows * paperRowStep + 55
                    : undefined,
              }}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const decision = decisions.find(
                  (item) =>
                    item === event.dataTransfer.getData("application/x-stamp"),
                );
                if (
                  decision &&
                  event.target instanceof HTMLElement &&
                  event.target.closest("article")
                )
                  stamp(decision);
              }}
            >
              {docket.papers.map((paper, index) => {
                const position = positions[paper.id] ?? defaultPosition(index);
                return (
                  <article
                    key={paper.id}
                    className={`paper paper-${paper.id}`}
                    aria-label={documents[paper.id].title}
                    style={{
                      left: Math.min(
                        position.x,
                        Math.max(8, boardWidth - paperWidth - 8),
                      ),
                      top: position.y,
                      zIndex: position.z,
                      transform: `rotate(${position.rotation}deg)`,
                    }}
                  >
                    <div className="paper-head">
                      <button
                        className="grip"
                        onPointerDown={(event) =>
                          beginDrag(event, paper.id, position)
                        }
                        onPointerMove={move}
                        onLostPointerCapture={() => {
                          drag.current = undefined;
                        }}
                        onClick={() =>
                          setPositions((current) => ({
                            ...current,
                            [paper.id]: { ...position, z: ++depth.current },
                          }))
                        }
                      >
                        {documents[paper.id].title}
                      </button>
                      <button
                        className="rotate"
                        aria-label={`Girar ${documents[paper.id].title}`}
                        onClick={() =>
                          setPositions((current) => ({
                            ...current,
                            [paper.id]: {
                              ...position,
                              rotation: position.rotation === 0 ? 7 : 0,
                              z: ++depth.current,
                            },
                          }))
                        }
                      >
                        ↻
                      </button>
                    </div>
                    <div className="fields">
                      {allFields(paper.id)
                        .filter((field) => field in paper.values)
                        .map((field) => (
                          <div className="field" key={field}>
                            <span>{locale.t("field." + field)}</span>
                            <button
                              aria-label={`${documents[paper.id].title} · ${locale.t("field." + field)} · ${paper.values[field]}`}
                              aria-pressed={Boolean(
                                first &&
                                sameKey(first, { paper: paper.id, field }),
                              )}
                              onClick={() => select({ paper: paper.id, field })}
                            >
                              {paper.values[field]}
                            </button>
                          </div>
                        ))}
                    </div>
                    {paper.id === docket.papers[0]?.id && currentStamp && (
                      <span className={`imprint ${currentStamp}`}>
                        <span
                          className={`stamp-mark ${currentStamp}`}
                          aria-hidden="true"
                        />
                        {locale.t("stamped." + currentStamp)}
                      </span>
                    )}
                  </article>
                );
              })}
              <button className="reset" onClick={() => setPositions({})}>
                Ordenar papeles
              </button>
            </div>
          </div>
          <aside className="case-panel">
            <div>
              <span className="eyebrow">
                Turno {docket.ticket} ·{" "}
                {docket.transfer
                  ? "Competencia: ventanilla 04"
                  : "Competencia: ventanilla 07"}
              </span>
              <h3>{docket.name}</h3>
              <p className="quote">“{docket.speech}”</p>
            </div>
            <div className="missing">
              {procedures[docket.procedure].documents
                .filter((id) => !docket.papers.some((paper) => paper.id === id))
                .map((id) => (
                  <button
                    key={id}
                    onClick={() =>
                      dispatch({
                        type: "Inspect",
                        caseId,
                        evidence: [{ paper: id }],
                      })
                    }
                  >
                    Solicitar {documents[id].title.toLowerCase()}
                  </button>
                ))}
            </div>
            {questions.map((key) => (
              <button
                key={key}
                onClick={() =>
                  dispatch({ type: "Question", caseId, finding: key })
                }
              >
                {key.endsWith(":ink")
                  ? "¿Por qué firmó con tinta negra?"
                  : defects[key.split(":")[0] as Defect].question}
              </button>
            ))}
            {docket.bribe && !current?.bribe && (
              <div className="envelope">
                {current?.revealed ? (
                  <>
                    <strong>{bribes[docket.bribe].title}</strong>
                    <p>{bribes[docket.bribe].text}</p>
                    <ul className="tender" aria-label="Dinero ofrecido">
                      {bribes[docket.bribe].tender.map((piece, index) => (
                        <li key={index} className={piece.kind}>
                          <span className="eyebrow">
                            {piece.kind === "coin" ? "Moneda" : "Billete"}
                          </span>
                          <b>S/ {piece.value}</b>
                        </li>
                      ))}
                    </ul>
                    <p>
                      Total · <strong>S/ {bribeCash(docket.bribe)}</strong>
                      {has(game, "pocket") && (
                        <>
                          {" "}
                          · Con Bolsillo profundo{" "}
                          <strong>
                            S/ {Math.floor(bribeCash(docket.bribe) * 1.5)}
                          </strong>
                        </>
                      )}
                    </p>
                    <div className="actions">
                      {(["accept", "return", "report"] as const).map(
                        (choice) => (
                          <button
                            key={choice}
                            onClick={() =>
                              dispatch({ type: "ResolveBribe", caseId, choice })
                            }
                          >
                            {
                              {
                                accept: "Aceptar",
                                return: "Devolver",
                                report: "Denunciar",
                              }[choice]
                            }
                          </button>
                        ),
                      )}
                    </div>
                  </>
                ) : (
                  <button
                    onClick={() => dispatch({ type: "RevealBribe", caseId })}
                  >
                    Revisar entre los papeles
                  </button>
                )}
              </div>
            )}
            {current?.bribe === "accept" && (
              <p className="warning">
                Si sellas RECHAZADO, cobras otro tanto y puede denunciarte.
              </p>
            )}
            {((game.order === "backdate" && game.target === docket.ticket) ||
              (game.order === "lose" && game.target === docket.ticket) ||
              (has(game, "lost") && !game.usedDiscard)) && (
              <div className="actions">
                {game.order === "backdate" && game.target === docket.ticket && (
                  <button
                    disabled={current?.backdated}
                    onClick={() => dispatch({ type: "Backdate", caseId })}
                  >
                    {current?.backdated
                      ? "Resolución antedatada"
                      : "Poner fecha de ayer"}
                  </button>
                )}
                {((game.order === "lose" && game.target === docket.ticket) ||
                  (has(game, "lost") && !game.usedDiscard)) && (
                  <button onClick={() => dispatch({ type: "Discard", caseId })}>
                    Mandar a la papelera
                  </button>
                )}
              </div>
            )}
            <p className="feedback" role="status">
              {feedback}
            </p>
            <div className="stamps" aria-label="Sellos">
              {decisions.map((decision, index) => (
                <button
                  key={decision}
                  className={decision}
                  aria-pressed={currentStamp === decision}
                  draggable
                  onDragStart={(event) =>
                    event.dataTransfer.setData("application/x-stamp", decision)
                  }
                  onClick={() => stamp(decision)}
                >
                  <span
                    className={`stamp-mark ${decision}`}
                    aria-hidden="true"
                  />{" "}
                  {locale.t(decision)} <kbd>{index + 1}</kbd>
                </button>
              ))}
            </div>
            {currentStamp === "observe" && (
              <fieldset className="observations">
                <legend>Hoja de observaciones</legend>
                {documentIds
                  .filter((id) =>
                    (
                      procedures[docket.procedure].documents as DocumentId[]
                    ).includes(id),
                  )
                  .map((id) => {
                    const present = docket.papers.find(
                      (paper) => paper.id === id,
                    );
                    const fields = allFields(id).flatMap((field) =>
                      defectsByPaper[id][field] &&
                      present &&
                      field in present.values
                        ? [{ field, kind: defectsByPaper[id][field] }]
                        : [],
                    );
                    return (
                      <details
                        key={id}
                        open={
                          current.marked.some(
                            (key) => key.split(":")[1] === id,
                          ) || undefined
                        }
                      >
                        <summary>{documents[id].title}</summary>
                        {[
                          { field: undefined, kind: "missing" as const },
                          ...fields,
                        ].map(({ field, kind }) => {
                          const key = [kind, id, field ?? ""].join(":");
                          return (
                            <label key={key}>
                              <input
                                type="checkbox"
                                checked={reasons.includes(key)}
                                onChange={(event) =>
                                  setReasons(
                                    event.target.checked
                                      ? [...reasons, key]
                                      : reasons.filter(
                                          (reason) => reason !== key,
                                        ),
                                  )
                                }
                              />
                              {field
                                ? `${locale.t("field." + field)} · ${field === "ink" ? "Tinta no autorizada" : defects[kind].title}`
                                : "Documento ausente"}
                            </label>
                          );
                        })}
                      </details>
                    );
                  })}
              </fieldset>
            )}
            <button
              className="primary"
              disabled={
                !currentStamp || (currentStamp === "observe" && !reasons.length)
              }
              onClick={() =>
                dispatch({ type: "SubmitApplication", caseId, reasons })
              }
            >
              Entregar expediente
            </button>
            <CloseButton game={game} />
          </aside>
        </div>
      )}
    </section>
  );
}

function CloseButton({ game }: { game: Game }) {
  const untimed = useGame((state) => state.settings.untimed);
  const dispatch = useGame((state) => state.dispatch);
  if (!untimed && (game.current || game.queue.length)) return null;
  return (
    <button onClick={() => dispatch({ type: "CloseWorkday" })}>
      Cerrar jornada
    </button>
  );
}

export const dayDate = (day: number) =>
  new Intl.DateTimeFormat("es-PE", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(date(day)));
