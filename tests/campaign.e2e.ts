import { start, type Game } from "../src/application/game";
import { auditDay } from "../src/content/week";
import { expect, test, type Page } from "@playwright/test";

const action = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
async function begin(page: Page) {
  await page.goto("/");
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

test("stacks the title above the complete office frame at every viewport size", async ({
  page,
}) => {
  const title = page.locator(".title-screen");
  const office = page.locator('.office[data-scene="title"]');
  const canvas = office.locator("canvas");
  for (const width of [390, 815, 1500]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(canvas).toBeVisible();
    const titleBox = await title.boundingBox();
    const officeBox = await office.boundingBox();
    const canvasBox = await canvas.boundingBox();
    if (!titleBox || !officeBox || !canvasBox)
      throw new Error("Missing title frame");
    expect(officeBox.y).toBeGreaterThanOrEqual(
      titleBox.y + titleBox.height - 1,
    );
    expect(Math.abs(officeBox.width - titleBox.width)).toBeLessThan(1);
    expect(Math.abs(officeBox.width - canvasBox.width)).toBeLessThan(1);
    expect(canvasBox.width / canvasBox.height).toBeCloseTo(3, 2);
  }
});

test("reuses the draggable desk and distinguishes matches from incompatible fields", async ({
  page,
}) => {
  await begin(page);
  await action(page, "Abrir ventanilla").click();
  await action(page, /Llamar siguiente/).click();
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
