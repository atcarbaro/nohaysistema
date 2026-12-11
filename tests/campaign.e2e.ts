import { start, type Game } from "../src/application/game";
import { auditDay } from "../src/content/week";
import { expect, test, type Page } from "@playwright/test";

const action = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
async function begin(page: Page) {
  await page.goto("/");
  await action(page, "Saltar intro").click();
  await action(page, "Ajustes").click();
  await page.getByLabel("Jornada sin límite de tiempo").check();
  await page.getByLabel("Efectos de sonido").uncheck();
  await action(page, "Cerrar").click();
  await action(page, "Nueva partida").click();
}
async function submit(page: Page, decision = /^Aprobar/) {
  await action(page, decision).click();
  await action(page, "Entregar expediente").click();
}

test("offers the intro on first visit and lets players replay it from settings", async ({
  page,
}) => {
  await page.goto("/");
  await expect(action(page, "Ver introducción")).toHaveCount(0);
  await action(page, "Saltar intro").click();
  await expect(action(page, "Nueva partida")).toBeVisible();
  await page.reload();
  await expect(action(page, "Nueva partida")).toBeVisible();
  await expect(page.locator("#intro-screen")).toBeHidden();
  await page.route("**/intro.mp4", (route) => route.abort());
  await action(page, "Ajustes").click();
  await action(page, "Ver introducción").click();
  await expect(page.locator("#intro-screen")).toBeVisible();
  await expect(page.getByRole("status")).toContainText("no pudo cargar");
  await action(page, "Ir al juego").click();
  await expect(action(page, "Ajustes")).toBeFocused();
});

test("plays the intro inline and opens the menu when the video ends", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const nativePlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.id === "intro-video" && !this.muted) {
        this.dataset.playRequestedAt = String(performance.now());
        return Promise.reject(
          new DOMException("Autoplay blocked", "NotAllowedError"),
        );
      }
      return nativePlay.call(this);
    };
  });
  let releaseVideo!: () => void;
  const pendingVideo = new Promise<void>((resolve) => {
    releaseVideo = resolve;
  });
  await page.route("**/intro.mp4", async (route) => {
    await pendingVideo;
    await route.continue();
  });
  await page.setViewportSize({ width: 2560, height: 1295 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const media = page.locator(".intro-media");
  const stage = await page.locator(".intro-stage").boundingBox();
  expect(stage?.width).toBe(2560);
  expect(stage!.y + stage!.height).toBeCloseTo(1295, 0);
  const loading = page.locator("#intro-status");
  expect(await loading.boundingBox()).toEqual(stage);
  await expect(loading).toHaveCSS(
    "background-image",
    /mesa-de-partes-panorama/,
  );
  const wide = await media.boundingBox();
  expect(wide?.width).toBe(1280);
  expect(wide?.height).toBe(720);
  expect(wide?.x).toBeCloseTo(640, 0);
  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await media.boundingBox();
  expect(mobile?.width).toBe(390);
  expect(mobile!.width / mobile!.height).toBeCloseTo(16 / 9);
  const introVideo = page.locator("#intro-video");
  await expect(introVideo).not.toHaveAttribute("controls");
  await expect(page.locator(".intro-bar")).toBeHidden();
  await expect(page.getByRole("status")).toHaveText("Cargando introducción…");
  await expect(page.locator(".intro-paint-stroke")).toHaveCSS(
    "animation-name",
    "intro-brushstroke",
  );
  await expect(introVideo).toHaveJSProperty("muted", true);
  expect(Number(await introVideo.getAttribute("data-play-requested-at"))).toBeGreaterThanOrEqual(3490);
  await expect(loading).toHaveAttribute("data-loading", "");
  await expect(action(page, "Reproducir con sonido")).toHaveCount(0);
  releaseVideo();
  await expect
    .poll(() => introVideo.evaluate((element) => (element as HTMLVideoElement).currentTime))
    .toBeGreaterThan(0);
  await expect(page.locator("#intro-status")).toBeHidden();
  await expect(action(page, "Saltar intro")).toBeVisible();
  await expect(action(page, "Activar sonido")).toBeVisible();
  await introVideo.evaluate((element) => {
    const video = element as HTMLVideoElement;
    video.currentTime = video.duration - 0.25;
  });
  await expect(action(page, "Nueva partida")).toBeVisible();
  await page.reload();
  await expect(page.locator("#intro-screen")).toBeHidden();
});

test("stacks the title above the complete office frame at every viewport size", async ({
  page,
}) => {
  const title = page.locator(".title-screen");
  const office = page.locator('.office[data-scene="title"]');
  const canvas = office.locator("canvas");
  for (const width of [390, 815, 2560]) {
    await page.setViewportSize({ width, height: width === 2560 ? 1295 : 900 });
    await page.goto("/");
    if (width === 390) await action(page, "Saltar intro").click();
    await expect(canvas).toBeVisible();
    const titleBox = await title.boundingBox();
    const officeBox = await office.boundingBox();
    const canvasBox = await canvas.boundingBox();
    if (!titleBox || !officeBox || !canvasBox)
      throw new Error("Missing title frame");
    expect(titleBox.x).toBe(0);
    expect(titleBox.width).toBe(width);
    expect(officeBox.y).toBeGreaterThanOrEqual(
      titleBox.y + titleBox.height - 1,
    );
    expect(Math.abs(officeBox.width - titleBox.width)).toBeLessThan(1);
    expect(canvasBox.width).toBeLessThanOrEqual(Math.min(width, 1344));
    expect(canvasBox.x + canvasBox.width / 2).toBeCloseTo(width / 2, 0);
    expect(canvasBox.width / canvasBox.height).toBeCloseTo(3, 2);
    const titleHeading = await title.getByRole("heading", { level: 1 }).boundingBox();
    const tagline = await title.getByText("Cinco jornadas", { exact: false }).boundingBox();
    expect(titleHeading!.y + titleHeading!.height).toBeLessThan(tagline!.y);
    if (width === 2560) {
      expect(titleBox.height).toBeLessThan(350);
      await action(page, "Nueva partida").click();
      const gameCanvas = page.locator('.office[data-scene="bulletin"] canvas');
      await expect(gameCanvas).toBeVisible();
      expect((await gameCanvas.boundingBox())?.height).toBe(canvasBox.height);
    }
  }
});

test("reuses the draggable desk and distinguishes matches from incompatible fields", async ({
  page,
}) => {
  await begin(page);
  await action(page, "Abrir ventanilla").click();
  await action(page, /Llamar siguiente/).click();
  const deskBox = await page.getByRole("region", { name: "Escritorio" }).boundingBox();
  expect(deskBox?.x).toBe(0);
  expect(deskBox?.width).toBe(page.viewportSize()?.width);
  const paper = page.getByRole("article", { name: "Cédula de identidad" });
  const handle = await action(page, "Cédula de identidad").boundingBox();
  const initial = await paper.boundingBox();
  if (!handle || !initial) throw new Error("Missing paper");
  await page.mouse.move(handle.x + 10, handle.y + 8);
  await page.mouse.down();
  await page.mouse.move(handle.x + 60, handle.y + 22, { steps: 8 });
  await page.mouse.up();
  expect((await paper.boundingBox())!.x).toBeGreaterThan(initial.x + 20);
  await submit(page);
  await action(page, /Llamar siguiente/).click();
  const identityBox = await paper.boundingBox();
  const formBox = await page
    .getByRole("article", { name: "Formulario único" })
    .boundingBox();
  expect(formBox!.x - (identityBox!.x + identityBox!.width)).toBeCloseTo(20);
  await action(page, /Cotejar/).click();
  await action(page, /Cédula de identidad · DNI/).click();
  await action(page, /Formulario único · Nombre/).click();
  await expect(page.getByRole("status")).toContainText(
    "Estos campos no se pueden cotejar",
  );
  await action(page, /Cédula de identidad · DNI/).click();
  await action(page, /Formulario único · DNI/).click();
  await expect(page.getByRole("status")).toContainText("Los campos coinciden");
});

test("plays five shifts with corruption, pays rent, and reopens the Archive offline", async ({
  page,
  context,
}) => {
  await begin(page);
  for (let day = 0; day < 4; day++) {
    await expect(
      page.getByText("Jornada " + (day + 1) + " / 5", { exact: true }),
    ).toBeVisible();
    await action(page, "Abrir ventanilla").click();
    await expect(
      page.getByRole("region", { name: "Orden de Benavides" }),
    ).toBeVisible();
    for (let slot = 0; slot < 3; slot++) {
      await action(page, /Llamar siguiente/).click();
      if (slot === 2) {
        if (day === 1 || day === 3)
          await action(page, "Revisar entre los papeles").click();
        const tender = page.getByRole("list", { name: "Dinero ofrecido" });
        await expect(tender.getByRole("listitem")).toHaveCount(
          day === 2 ? 2 : 1,
        );
        await expect(tender.getByRole("listitem").first()).toContainText(
          day === 0 ? "S/ 5" : day === 2 ? "S/ 100" : "S/ 20",
        );
        await action(
          page,
          day === 0 || day === 2 ? "Aceptar" : "Denunciar",
        ).click();
      }
      await submit(page);
    }
    await action(page, "Cerrar jornada").click();
    await action(page, "Elegir carta").click();
    const choices = page.locator(".choices").getByRole("button");
    await expect(choices).toHaveCount(3);
    if (day === 0) {
      const progress = await page.locator(".run-progress").boundingBox();
      const selection = await page.locator(".card-selection").boundingBox();
      const first = await choices.first().boundingBox();
      const last = await choices.last().boundingBox();
      expect(selection!.y).toBeCloseTo(progress!.y + progress!.height);
      expect(selection!.width).toBeGreaterThan(1100);
      expect(first!.y).toBe(last!.y);
    }
    await choices.first().click();
  }
  await expect(
    page.getByRole("heading", { name: "Sra. Tinta Azul" }),
  ).toBeVisible();
  await action(page, "Iniciar auditoría").click();
  await action(page, "Tinta azul").click();
  for (let slot = 0; slot < 3; slot++) {
    await action(page, /Llamar siguiente/).click();
    if (slot !== 1) await submit(page);
    else {
      await action(page, /Formulario único · Tinta · Negra/).click();
      await action(page, /^Observar/).click();
      await page.getByLabel(/Tinta no autorizada/).check();
      await action(page, "Entregar expediente").click();
    }
  }
  await action(page, "Cerrar jornada").click();
  await expect(
    page.getByText(/Auditoría aprobada.*Revisó.*expedientes/),
  ).toBeVisible();
  await action(page, "Elegir carta").click();
  await page.locator(".choices").getByRole("button").first().click();
  await action(page, "Ir al domingo").click();
  await expect(page.getByText("S/ 200", { exact: true })).toBeVisible();
  await action(page, "Pagar el alquiler").click();
  await expect(
    page.getByRole("heading", { name: "Semana aprobada" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Ojo de notario/ }).click();
  await expect(
    page.getByRole("button", { name: /Ojo de notario/ }),
  ).toBeDisabled();
  await page.waitForFunction(async () =>
    Boolean(
      (await navigator.serviceWorker.ready).active &&
      navigator.serviceWorker.controller,
    ),
  );
  await page.waitForFunction(
    () =>
      new Promise<boolean>((resolve) => {
        const request = indexedDB.open("vuelve-manana", 1);
        request.onsuccess = () => {
          const read = request.result
            .transaction("save")
            .objectStore("save")
            .get("campaign");
          read.onsuccess = () => {
            request.result.close();
            resolve(
              read.result?.version === 6 &&
                read.result?.profile?.unlocked?.includes("notary") &&
                read.result?.game?.phase === "ending",
            );
          };
        };
      }),
  );
  await context.setOffline(true);
  await page.reload();
  await action(page, "Continuar partida").click();
  await expect(
    page.getByRole("heading", { name: "Semana aprobada" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Ojo de notario/ }),
  ).toBeDisabled();
  await action(page, "Intentar otra semana").click();
  await expect(page.getByText("Jornada 1 / 5", { exact: true })).toBeVisible();
});

test("shows Benavides's warning and allows rent after the first exceeded audit", async ({
  page,
}) => {
  await page.goto("/");
  await action(page, "Saltar intro").click();
  await expect(action(page, "Nueva partida")).toBeVisible();
  const initial = start(101);
  const game: Game = {
    ...initial,
    day: auditDay,
    phase: "counter",
    suspicion: 80,
    balance: 220,
    order: "backdate",
    report: { ...initial.report, accepted: 1 },
    resolutions: Array.from({ length: 7 }, (_, index) => ({
      day: 0,
      ticket: 100 + index,
      name: "Turno " + index,
      decision: "approve",
      fault: "irregularApproval",
    })),
  };
  await page.evaluate(
    (game) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("vuelve-manana", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const transaction = request.result.transaction("save", "readwrite");
          transaction.oncomplete = () => {
            request.result.close();
            resolve();
          };
          transaction.onerror = () => reject(transaction.error);
          transaction.objectStore("save").put(
            {
              version: 6,
              game,
              settings: {
                untimed: true,
                sound: false,
                scale: 1,
                reducedMotion: true,
              },
              profile: { files: 0, unlocked: [], ledger: [] },
            },
            "campaign",
          );
        };
      }),
    game,
  );
  await page.reload();
  await action(page, "Continuar partida").click();
  await action(page, "Cerrar jornada").click();
  await expect(page.getByText(/Auditoría con amonestación/)).toBeVisible();
  await expect(
    page.getByRole("complementary", { name: "Memorándum de Benavides" }),
  ).toContainText("S/ 50");
  await action(page, "Elegir carta").click();
  await page.locator(".choices").getByRole("button").first().click();
  await action(page, "Ir al domingo").click();
  await action(page, "Pagar el alquiler").click();
  await expect(
    page.getByRole("heading", { name: "Semana completada con amonestación" }),
  ).toBeVisible();
});
