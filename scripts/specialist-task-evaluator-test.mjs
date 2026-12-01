import assert from "node:assert/strict";
import { runSpecialistTaskEvaluations } from "../evolution-engine/specialist-task-evaluator.mjs";

const task = { taskId: "robotics:rigid-body-dynamics-3d", domain: "robotics", workstream: "rigid-body-dynamics-3d" };
const adapter = { id: "robotics-rigid-body-dynamics-3d",
  supports: item => item.domain === "robotics" && item.workstream === "rigid-body-dynamics-3d",
  execute: () => ({ energy: 1.25, stable: true }) };

const denied = runSpecialistTaskEvaluations({ tasks: [task], adapters: [adapter] });
assert.equal(denied.status, "blocked-evaluation-not-authorized");
assert.equal(denied.passed, 0);

const passed = runSpecialistTaskEvaluations({ tasks: [task], adapters: [adapter], evaluationAuthorized: true });
assert.equal(passed.status, "passed");
assert.equal(passed.passed, 1);
assert.equal(passed.results[0].evidence.schemaVersion, 1);
assert.equal(passed.safety.sourceWrites, false);

const missing = runSpecialistTaskEvaluations({ tasks: [task], adapters: [], evaluationAuthorized: true });
assert.equal(missing.blocked, 1);

const ambiguous = runSpecialistTaskEvaluations({ tasks: [task], adapters: [adapter, { ...adapter, id: "robotics-second-adapter" }], evaluationAuthorized: true });
assert.equal(ambiguous.results[0].status, "blocked-ambiguous-adapter");

const failed = runSpecialistTaskEvaluations({ tasks: [task], adapters: [{ ...adapter, execute: () => { throw new Error("reference failure"); } }], evaluationAuthorized: true });
assert.equal(failed.failed, 1);
assert.equal(failed.results[0].status, "failed");

assert.throws(() => runSpecialistTaskEvaluations({ tasks: [task], adapters: [{ ...adapter, execute: undefined }], evaluationAuthorized: true }), /Invalid or duplicate/);
console.log("PASS specialist task evaluator authorization, adapter uniqueness, bounded evidence, and failure handling.");
