import fs from "node:fs";
import assert from "node:assert/strict";

const workflow = fs.readFileSync(new URL("../.github/workflows/pages.yml", import.meta.url), "utf8");
assert.match(workflow, /workflow_dispatch:/, "production release must be manually triggered");
assert.match(workflow, /release_approved:/, "release must expose explicit approval input");
assert.match(workflow, /type: boolean/, "approval must be a boolean input");
assert.match(workflow, /if: github\.ref == 'refs\/heads\/main' && inputs\.release_approved == true/, "deployment must require main and explicit approval");
assert.match(workflow, /needs: \[build, browser-audit\]/, "deployment must depend on build and browser audit");
assert.match(workflow, /verify-live:/, "live deployment verification job is required");
assert.doesNotMatch(workflow, /^\s+push:/m, "push must not automatically deploy production");
assert.match(workflow, /npm audit --audit-level=high/, "dependency audit must run before release");
assert.match(workflow, /npm test/, "deterministic regression suite must run before release");
assert.match(workflow, /npm run test:e2e/, "browser end-to-end audit must run before release");
console.log("PASS — production deployment is manual, approval-gated, main-only and dependent on security, regression, build, browser and live verification.");
