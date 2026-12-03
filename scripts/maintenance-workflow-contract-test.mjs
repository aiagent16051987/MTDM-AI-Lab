import fs from "node:fs";
import assert from "node:assert/strict";

const workflow = fs.readFileSync(new URL("../.github/workflows/autonomous-maintenance.yml", import.meta.url), "utf8");
assert.ok(workflow.includes("Ensure generated simulation staging directory exists"));
assert.ok(workflow.includes("mkdir -p generated-simulations"));
assert.ok(workflow.includes("test -f generated-simulations/.gitkeep"));
assert.ok(workflow.includes("generated-simulations/"));
assert.ok(workflow.includes("Create review-only pull request"));

const maintenanceRunner = fs.readFileSync(new URL("../scripts/run-autonomous-maintenance.mjs", import.meta.url), "utf8");
assert.ok(maintenanceRunner.includes("unverifiedAcceptanceCriteria"));
assert.ok(maintenanceRunner.includes("engineeringAcceptanceCriteriaVerified"));
assert.ok(maintenanceRunner.includes("qualification: specialistTaskEvaluation.qualification"));
assert.ok(maintenanceRunner.includes("specialistTaskEvaluation.engineeringAcceptanceCriteriaVerified!==false"));

console.log("PASS — maintenance staging and engineering qualification disclosure contracts.");
