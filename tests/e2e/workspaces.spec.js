import { test, expect } from "@playwright/test";

const workspaces = [
  ["electronics", /Electronics/i],
  ["iot", /IoT Lab/i],
  ["ai", /AI Lab/i],
  ["robotics", /Robotics/i],
  ["quantum", /Quantum/i],
  ["nano", /Nano Lab/i],
  ["printing", /3D Printing/i],
  ["advanced-engineering", /Advanced Engineering/i]
];

test("all eight public workspaces navigate and expose exactly one active panel", async ({ page }) => {
  await page.goto("./");
  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveCount(8);
  await expect(page.locator("#research")).toBeHidden();
  await expect(page.getByRole("tab", { name: /Research Hub/i })).toHaveCount(0);

  for (const [id, label] of workspaces) {
    await page.getByRole("tab", { name: label }).click();
    await expect(page.locator("#" + id)).toBeVisible();
    await expect(page.getByRole("tab", { name: label })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("main .workspace:visible")).toHaveCount(1);
  }
});

test("workspace tabs support keyboard navigation", async ({ page }) => {
  await page.goto("./");
  const first = page.getByRole("tab", { name: /Electronics/i });
  await first.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /IoT Lab/i })).toBeFocused();
  await expect(page.locator("#iot")).toBeVisible();
  await page.keyboard.press("End");
  await expect(page.getByRole("tab", { name: /Advanced Engineering/i })).toBeFocused();
  await expect(page.locator("#advanced-engineering")).toBeVisible();
});

test("electronics guided circuit runs and produces exportable results", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /Electronics/i }).click();
  await page.locator("#loadDivider").click();
  await page.locator("#runSim").click();
  await expect(page.locator("#simStatus")).toHaveText("COMPLETE", { timeout: 45_000 });
  await expect(page.locator("#exportCsv")).toBeEnabled();
  await expect(page.locator("#simLog")).toContainText("PASS");
});

test("IoT local synthetic stream starts, updates telemetry and stops", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /IoT Lab/i }).click();
  await page.locator("#sensorStart").click();
  await expect(page.locator("#sensorStatus")).toHaveText("LOCAL STREAM");
  await expect(page.locator("#voltageValue")).not.toHaveText("—");
  await page.locator("#sensorStop").click();
  await expect(page.locator("#sensorStatus")).toHaveText("STOPPED");
});

test("AI model trains on its built-in synthetic teaching dataset", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /AI Lab/i }).click();
  await expect.poll(async () => page.evaluate(() => Boolean(window.tf)), { timeout: 30_000 })
    .toBe(true);
  await page.locator("#aiEpochs").fill("5");
  await page.locator("#trainModel").click();
  await expect(page.locator("#aiStatus")).toHaveText("TRAINED", { timeout: 85_000 });
  await expect(page.locator("#classify")).toBeEnabled();
  await page.locator("#classify").click();
  await expect(page.locator("#prediction b")).not.toContainText("Awaiting");
});

test("circuit CSV export contains real newline-delimited rows", async ({ page }) => {
  await page.goto("./");
  await page.locator("#loadDivider").click();
  await page.locator("#runSim").click();
  await expect(page.locator("#simStatus")).toHaveText("COMPLETE", { timeout: 45_000 });
  const downloadPromise = page.waitForEvent("download");
  await page.locator("#exportCsv").click();
  const download = await downloadPromise;
  const fs = await import("node:fs/promises");
  const file = await download.path();
  const csv = await fs.readFile(file, "utf8");
  expect(csv.split(/\r?\n/).length).toBeGreaterThan(2);
  expect(csv).toContain("x,value");
});

test("3D printing estimator responds and reports a result", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /3D Printing/i }).click();
  await expect(page.locator("#print3dStatus")).not.toHaveText("LOADING 3D", { timeout: 30_000 });
  await page.locator("#printEstimate").click();
  await expect(page.locator("#printEstimateStatus")).not.toHaveText("NOT CALCULATED");
  await expect(page.locator("#printVolume")).not.toHaveText("—");
  await expect.poll(async () => Number.parseFloat(await page.locator("#printMass").innerText())).toBeGreaterThan(1);
  await expect(page.locator("#printEstimateLog")).not.toBeEmpty();
});

test("FDM machine speed changes the estimated build duration", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /3D Printing/i }).click();
  await page.locator("#printEstimate").click();
  await expect(page.locator("#printEstimateStatus")).toHaveText("ESTIMATE READY");
  const atDefaultSpeed = Number.parseFloat(await page.locator("#printTime").innerText());
  await page.locator("#printSpeed").fill("100");
  await page.locator("#printEstimate").click();
  const atHigherSpeed = Number.parseFloat(await page.locator("#printTime").innerText());
  expect(atHigherSpeed).toBeLessThan(atDefaultSpeed);
});

test("3D geometry dimensions change volume and invalid dimensions are rejected", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /3D Printing/i }).click();
  await page.locator("#printEstimate").click();
  await expect(page.locator("#printVolume")).toHaveText("48.00 cm³");
  await page.locator("#printX").fill("80");
  await page.locator("#printX").dispatchEvent("change");
  await page.locator("#printEstimate").click();
  await expect(page.locator("#printVolume")).toHaveText("96.00 cm³");
  await page.locator("#printX").fill("0");
  await page.locator("#printEstimate").click();
  await expect(page.locator("#printEstimateStatus")).toHaveText("CHECK INPUT");
  await expect(page.locator("#printEstimateLog")).toContainText("X must be");
});

test("non-extrusion processes disclose that infill is not used in material accounting", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /3D Printing/i }).click();
  await page.locator("#printProcess").selectOption("sla");
  await expect(page.locator("#printInfill")).toBeDisabled();
  await expect(page.locator("#printSpeed")).toBeDisabled();
  await page.locator("#printEstimate").click();
  await expect(page.locator("#printEstimateLog")).toContainText("infill input ignored for this process family");
});

test("bioprinting remains research-only and cannot produce a material estimate", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /3D Printing/i }).click();
  await page.locator("#printProcess").selectOption("bio");
  await expect(page.locator("#printEstimate")).toBeDisabled();
  await expect(page.locator("#printEstimateStatus")).toHaveText("RESEARCH OVERVIEW ONLY");
  await expect(page.locator("#printEstimateLog")).toContainText("no estimate is provided");
});

test("3D estimator remains usable when the preview CDN is unavailable", async ({ page }) => {
  await page.route("https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js", route => route.abort());
  await page.goto("./");
  await page.getByRole("tab", { name: /3D Printing/i }).click();
  await expect(page.locator("#print3dStatus")).toHaveText("3D PREVIEW UNAVAILABLE", { timeout: 30_000 });
  await page.locator("#printEstimate").click();
  await expect(page.locator("#printEstimateStatus")).toHaveText("ESTIMATE READY");
  await expect(page.locator("#printMass")).not.toHaveText("—");
});

test("mobile viewport keeps all workspace tabs reachable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  const nav = page.locator(".tabs");
  await expect(nav).toBeVisible();
  await page.getByRole("tab", { name: /3D Printing/i }).click();
  await expect(page.locator("#printing")).toBeVisible();
});


test("navigation does not produce uncaught JavaScript exceptions", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("./");
  for (const [id] of workspaces) {
    await page.locator('[data-tab="' + id + '"]').click();
    await expect(page.locator("#" + id)).toBeVisible();
  }
  expect(pageErrors, "uncaught browser exceptions").toEqual([]);
});

test("single-qubit gates and internal two-qubit research path respond", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /Quantum/i }).click();
  await page.locator('[data-gate="H"]').click();
  await expect(page.locator("#quantumP0")).toContainText("50");
  await page.locator("#quantumReset").click();
  await page.locator("#quantumMeasure").click();
  await expect(page.locator("#quantumLog")).not.toBeEmpty();

  await page.evaluate(() => window.mtdmShowTab("research"));
  await page.locator("#qBell").click();
  await expect(page.locator("#twoQubitState")).not.toBeEmpty();
  await expect(page.locator("#twoQubitProbabilities")).toContainText("50.0%");
});

test("nano dynamics and swarm prototype start and stop", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /Nano Lab/i }).click();
  await page.locator("#nanoStart").click();
  await expect(page.locator("#nanoStatus")).not.toHaveText("READY");
  await page.locator("#nanoStop").click();

  await page.evaluate(() => window.mtdmShowTab("research"));
  await page.locator("#swarmCount").fill("40");
  await expect(page.locator("#swarmCountValue")).toHaveText("40");
  await page.locator("#swarmStart").click();
  await expect(page.locator("#swarmStatus")).not.toHaveText("READY");
  await page.locator("#swarmPause").click();
});

test("Nano dynamics exposes deterministic energy observables and reproducible reset", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /Nano Lab/i }).click();
  await expect(page.locator("#nanoKinetic")).not.toHaveText("—");
  await expect(page.locator("#nanoPotential")).not.toHaveText("—");
  await expect(page.locator("#nanoTotal")).not.toHaveText("—");
  const initial = await page.locator("#nanoTotal").innerText();
  await page.locator("#nanoStart").click();
  await expect(page.locator("#nanoStatus")).toContainText("velocity-Verlet");
  await page.waitForTimeout(250);
  await page.locator("#nanoStop").click();
  await page.locator("#nanoReset").click();
  await expect(page.locator("#nanoTotal")).toHaveText(initial);
  await expect(page.locator("#nanoTemperature")).not.toHaveText("—");
});

test("Quantum gate sequence produces research validation evidence", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /Quantum/i }).click();
  await page.locator('[data-gate="H"]').click();
  await page.locator('[data-gate="H"]').click();
  await page.locator("#quantumValidate").click();
  await expect(page.locator("#quantumLog")).toContainText("RESEARCH VALIDATION · PASS");
  await expect(page.locator("#quantumLog")).toContainText("P sum 1.000000000000");
});

test("IoT latest telemetry can be recorded as provenance-labelled research evidence", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /IoT/i }).click();
  await page.locator("#sensorStart").click();
  await expect(page.locator("#sensorStatus")).toHaveText("LOCAL STREAM");
  await page.locator("#validateTelemetry").click();
  await expect(page.locator("#telemetryEvidenceStatus")).toContainText("EVIDENCE PASS");
  await expect(page.locator("#telemetryEvidenceStatus")).toContainText("synthetic-local-stream");
  await page.locator("#sensorStop").click();
});

test("AI holdout evidence is generated from actual model predictions", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /AI/i }).click();
  await page.locator("#aiEpochs").fill("5");
  await page.locator("#trainModel").click();
  await expect(page.locator("#aiEvidenceStatus")).toContainText("EVIDENCE PASS", { timeout: 90_000 });
  await expect(page.locator("#aiEvalStatus")).toHaveText("HOLDOUT COMPLETE");
});


test("advanced quantum workbench builds a Bell circuit and samples reproducibly", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /Quantum/i }).click();
  await page.locator("#qAddH0").click();
  await page.locator("#qAddCnot").click();
  await page.locator("#qRunCircuit").click();
  await expect(page.locator("#quantumAdvancedStatus")).toContainText("SIMULATION PASS");
  await expect(page.locator("#qProbabilities")).toContainText("|00⟩  50.0000%");
  await expect(page.locator("#qProbabilities")).toContainText("|11⟩  50.0000%");
  await page.locator("#qSampleCircuit").click();
  await expect(page.locator("#qSampleResults")).toContainText("10,000 seeded samples");
  await expect(page.locator("#qSampleResults")).toContainText("|00⟩");
  await expect(page.locator("#qSampleResults")).toContainText("|11⟩");
});

test("advanced engineering workbench executes all four existing domain engines", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("./");
  await page.getByRole("tab", { name: /Advanced Engineering/i }).click();
  await expect(page.locator("#advanced-engineering")).toBeVisible();

  await page.locator("#runAdvancedRobotics").click();
  await expect(page.locator("#advancedRoboticsStatus")).toContainText("PASS");
  await expect(page.locator("#advancedRoboticsOutput")).toContainText("DC motor");

  await page.locator("#runAdvancedElectronics").click();
  await expect(page.locator("#advancedElectronicsStatus")).toContainText("PASS");
  await expect(page.locator("#advancedElectronicsOutput")).toContainText("modified nodal analysis");

  await page.locator("#runAdvancedManufacturing").click();
  await expect(page.locator("#advancedManufacturingStatus")).toContainText("PASS");
  await expect(page.locator("#advancedManufacturingOutput")).toContainText("Layers:");

  await page.locator("#runAdvancedAI").click();
  await expect(page.locator("#advancedAIStatus")).toContainText("PASS");
  await expect(page.locator("#advancedAIOutput")).toContainText("Holdout accuracy:");

  expect(errors, "uncaught advanced workbench browser exceptions").toEqual([]);
});

test("advanced engineering workbench rejects invalid physical inputs safely", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /Advanced Engineering/i }).click();
  await page.locator("#advR1").fill("0");
  await page.locator("#runAdvancedElectronics").click();
  await expect(page.locator("#advancedElectronicsStatus")).toHaveText("INPUT / MODEL ERROR");
  await expect(page.locator("#advancedElectronicsOutput")).toContainText("invalid resistor");
});
