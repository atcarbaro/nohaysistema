import { useEffect, useRef } from "react";
import Phaser from "phaser";
import { lineMood } from "../application/game";
import { useGame } from "../application/store";
import { shiftLimit } from "../application/progression";
import { auditDay } from "../content/week";
import type { Docket } from "../domain/rules";
import intakeArt from "../assets/mesa-de-partes.webp";
import citizenArt from "../assets/ciudadanos.webp";
import routineArt from "../assets/publico.webp";
import houseArt from "../assets/casa.webp";
import staffArt from "../assets/personal.webp";

const ink = 0x1b1b2f;
const paper = 0xfff6e5;
const outfits = [0x2b59c3, 0xff5d8f, 0x3ddc97, 0xffc145];
const sprites = ["eulalia", "ruben", "nephew", "twins", "chato", "dog"];

const routine = [
  "glasses",
  "curls",
  "worker",
  "bandana",
  "cap",
  "braid",
] as const;
const routineByName: Readonly<Record<string, (typeof routine)[number]>> = {
  "Inés Quispe": "curls",
  "Mauro Pezo": "worker",
  "Clara Rivas": "bandana",
  "Néstor Apaza": "cap",
  "Ana Maita": "braid",
  "Luis Garay": "worker",
  "Hilda Cárdenas": "braid",
  "Damián Yupanqui": "glasses",
  "María Lozano": "curls",
  "Nora Puma": "bandana",
};
const sceneWidth = 960;
const sceneHeight = 320;
const counterEdge = 290;

function registerPortraits(
  texture: Phaser.Textures.Texture,
  frames: readonly string[],
  splitRatio: number,
  gutter = 0,
  trimBottomRatio = 0,
) {
  const { width, height } = texture.getSourceImage();
  const tile = Math.floor(width / 3);
  const split = Math.round(height * splitRatio);
  const trim = Math.round(height * trimBottomRatio);
  frames.forEach((key, index) => {
    const top = index < 3;
    texture.add(
      key,
      0,
      (index % 3) * tile,
      top ? 0 : split + gutter,
      tile,
      (top ? split : height - split - gutter) - trim,
    );
  });
}

class CounterScene extends Phaser.Scene {
  preload() {
    this.load.image("intake", intakeArt);
    this.load.image("citizens", citizenArt);
    this.load.image("routine", routineArt);
    this.load.image("house", houseArt);
    this.load.image("staff", staffArt);
  }

  create() {
    const background = this.add
      .image(sceneWidth / 2, sceneHeight / 2, "intake")
      .setDisplaySize(sceneWidth, sceneHeight);
    registerPortraits(this.textures.get("citizens"), sprites, 0.507, 4);
    registerPortraits(this.textures.get("routine"), routine, 0.5, 0, 0.02);
    if (this.textures.exists("staff")) {
      const staff = this.textures.get("staff");
      const { width, height } = staff.getSourceImage();
      const half = Math.floor(width / 2);
      staff.add("clerk", 0, 0, 0, half, height);
      staff.add("auditor", 0, half, 0, half, height);
    }
    const queueArt = this.add.graphics();
    const portrait = this.add
      .image(sceneWidth / 2, counterEdge, "citizens")
      .setOrigin(0.5, 1)
      .setVisible(false);
    const ledge = this.add.graphics().setDepth(1);
    const flash = this.add
      .rectangle(
        sceneWidth / 2,
        sceneHeight / 2,
        sceneWidth,
        sceneHeight,
        paper,
        0,
      )
      .setDepth(2);
    let sceneKey = "";
    let personKey = "";
    let lastQueue: Docket[] | undefined;
    const systemMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const render = (
      state: ReturnType<typeof useGame.getState>,
      previous?: ReturnType<typeof useGame.getState>,
    ) => {
      const game = state.playing ? state.game : null;
      const reducedMotion =
        state.settings.reducedMotion || systemMotion.matches;
      const key = game?.phase === "household" ? "house" : "intake";
      if (key !== sceneKey) {
        sceneKey = key;
        background.setTexture(key).setDisplaySize(sceneWidth, sceneHeight);
        ledge.clear();
        if (key !== "house")
          ledge.fillStyle(ink).fillRect(0, counterEdge - 2, sceneWidth, 4);
      }
      if (
        lastQueue !== game?.queue ||
        !previous ||
        Boolean(game) !== previous.playing
      ) {
        lastQueue = game?.queue;
        queueArt.clear();
        const people = game?.phase === "household" ? [] : (game?.queue ?? []);
        people.slice(0, 9).forEach((docket, index) => {
          const x = index < 4 ? 306 + index * 26 : 570 + (index - 4) * 26;
          const y = 193 + (index % 3) * 7;
          queueArt
            .fillStyle(ink, 0.83)
            .fillCircle(x, y, 12)
            .fillRoundedRect(x - 12, y + 11, 24, 46, 7)
            .fillStyle(outfits[docket.face % outfits.length], 0.8)
            .fillRoundedRect(x - 9, y + 14, 18, 39, 5);
        });
      }
      const docket = game?.current?.docket;
      const staff =
        !game || docket?.source === "legacy"
          ? "clerk"
          : game.day === auditDay && game.phase === "bulletin"
            ? "auditor"
            : undefined;
      const id = docket ? docket.id + docket.source : (staff ?? "");
      if (id !== personKey) {
        personKey = id;
        portrait.setVisible(false);
        this.tweens.killTweensOf(portrait);
        if (staff && this.textures.exists("staff")) {
          portrait
            .setTexture("staff", staff)
            .setPosition(game ? sceneWidth / 2 : 600, counterEdge);
          portrait
            .setScale(Math.min(295 / portrait.width, 239 / portrait.height))
            .setVisible(true);
        } else if (docket) {
          const special = sprites.includes(docket.source);
          const frame = special
            ? docket.source
            : (routineByName[docket.name] ??
              routine[docket.face % routine.length]);
          portrait
            .setTexture(special ? "citizens" : "routine", frame)
            .setPosition(sceneWidth / 2, counterEdge);
          portrait
            .setScale(Math.min(245 / portrait.width, 225 / portrait.height))
            .setVisible(true);
        }
        portrait.setAlpha(1);
        if (portrait.visible && !reducedMotion) {
          portrait.setY(counterEdge + 12).setAlpha(0.25);
          this.tweens.add({
            targets: portrait,
            y: counterEdge,
            alpha: 1,
            duration: 220,
            ease: "Quad.Out",
          });
        }
      }
      if (
        state.serial !== previous?.serial &&
        state.event?.type === "Stamp" &&
        !reducedMotion
      ) {
        const decision = state.event.decision;
        flash.setFillStyle(
          {
            approve: 0x3ddc97,
            observe: 0xffc145,
            reject: 0xff5d8f,
            refer: 0x2b59c3,
          }[decision],
        );
        this.tweens.killTweensOf(flash);
        flash.alpha = 0.21;
        this.tweens.add({ targets: flash, alpha: 0, duration: 200 });
      }
    };
    render(useGame.getState());
    const unsubscribe = useGame.subscribe(render);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, unsubscribe);
  }
}

export function Office() {
  const parent = useRef<HTMLDivElement>(null);
  const game = useGame((s) => s.game);
  const playing = useGame((s) => s.playing);
  const untimed = useGame((s) => s.settings.untimed);
  useEffect(() => {
    if (!parent.current) return;
    const engine = new Phaser.Game({
      type: Phaser.CANVAS,
      width: sceneWidth,
      height: sceneHeight,
      parent: parent.current,
      backgroundColor: "#1b1b2f",
      render: { antialias: true },
      banner: false,
      audio: { noAudio: true },
      scene: CounterScene,
    });
    return () => engine.destroy(true);
  }, []);
  const clock =
    480 +
    Math.min(
      540,
      Math.floor(
        ((game?.seconds ?? 0) / (game ? shiftLimit(game) : 240)) * 540,
      ),
    );
  const minute = String(clock % 60).padStart(2, "0");
  const docket = game?.current?.docket;
  return (
    <section
      className="office"
      data-scene={playing ? game?.phase : "title"}
      aria-label="Ventanilla 07"
    >
      <div className="office-canvas" ref={parent} aria-hidden="true" />
      <div className="office-overlay">
        <span className="enamel">
          {playing && game?.phase === "household"
            ? "EN CASA"
            : playing && game?.day === auditDay
              ? "CONTROL INTERNO"
              : playing && game
                ? "Mesa de Partes"
                : "N.º DE TURNO"}{" "}
          <b>{playing ? "07" : "047"}</b>
        </span>
        {playing &&
          game &&
          !["household", "saturday", "ending"].includes(game.phase) && (
            <div className="clock">
              <strong>
                {untimed
                  ? "Sin límite"
                  : `${String(Math.floor(clock / 60)).padStart(2, "0")}:${minute}`}
              </strong>
              <span>Cola · {game.queue.length}</span>
            </div>
          )}
        {playing && game?.phase === "counter" && docket && (
          <span className="ticket">
            N.º {docket.ticket} · {lineMood(game, docket)}
          </span>
        )}
      </div>
    </section>
  );
}
