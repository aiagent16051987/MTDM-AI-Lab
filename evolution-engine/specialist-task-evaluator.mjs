const ID = /^[a-z][a-z0-9-]{0,63}$/;
const MAX_RESULT_BYTES = 65536;

/**
 * Runs trusted, deterministic specialist evaluations against planned workstreams.
 * This is deliberately evaluation-only: it cannot propose patches, write files,
 * spawn processes, control hardware, merge changes, or release software.
 */
export function runSpecialistTaskEvaluations({ tasks, adapters, evaluationAuthorized = false }) {
  if (!Array.isArray(tasks) || !Array.isArray(adapters)) {
    throw new TypeError("Specialist evaluation requires task and adapter arrays");
  }
  if (evaluationAuthorized !== true) {
    return {
      schemaVersion: 1,
      mode: "evaluation-only",
      status: "blocked-evaluation-not-authorized",
      requestedTasks: tasks.length,
      evaluatedTasks: 0,
      passed: 0,
      failed: 0,
      blocked: tasks.length,
      results: [],
      safety: { sourceWrites: false, arbitraryCodeExecution: false, shellCommands: false,
        dependencyChanges: false, workflowChanges: false, hardwareControl: false,
        automaticMerge: false, automaticRelease: false }
    };
  }

  const ids = new Set();
  for (const adapter of adapters) {
    if (!adapter || !ID.test(adapter.id || "") || typeof adapter.supports !== "function" ||
        typeof adapter.execute !== "function" || ids.has(adapter.id)) {
      throw new TypeError("Invalid or duplicate trusted evaluation adapter");
    }
    ids.add(adapter.id);
  }

  const results = tasks.map(task => {
    const taskId = task?.taskId || null;
    if (!task || !ID.test(task.domain || "") || !ID.test(task.workstream || "")) {
      return { taskId, status: "blocked-invalid-task-contract" };
    }
    const matches = adapters.filter(adapter => adapter.supports(task));
    if (matches.length !== 1) {
      return { taskId, status: matches.length ? "blocked-ambiguous-adapter" : "blocked-no-specialist-adapter" };
    }
    try {
      const value = matches[0].execute();
      const serialized = JSON.stringify(value);
      if (serialized === undefined || Buffer.byteLength(serialized, "utf8") > MAX_RESULT_BYTES) {
        return { taskId, adapterId: matches[0].id, status: "failed-invalid-or-oversized-result" };
      }
      return {
        taskId,
        adapterId: matches[0].id,
        status: "passed",
        evidence: {
          schemaVersion: 1,
          checks: [{ id: "specialist-reference-evaluation", status: "passed",
            summary: "Trusted deterministic specialist evaluation completed; result is bounded and JSON-serializable." }]
        },
        result: JSON.parse(serialized)
      };
    } catch (error) {
      return { taskId, adapterId: matches[0].id, status: "failed",
        error: String(error?.message || error).slice(0, 1000) };
    }
  });

  const passed = results.filter(item => item.status === "passed").length;
  const failed = results.filter(item => item.status === "failed" || item.status === "failed-invalid-or-oversized-result").length;
  const blocked = results.length - passed - failed;
  return {
    schemaVersion: 1,
    mode: "evaluation-only",
    status: failed || blocked ? "incomplete" : "passed",
    requestedTasks: tasks.length,
    evaluatedTasks: results.length,
    passed,
    failed,
    blocked,
    results,
    safety: { sourceWrites: false, arbitraryCodeExecution: false, shellCommands: false,
      dependencyChanges: false, workflowChanges: false, hardwareControl: false,
      automaticMerge: false, automaticRelease: false }
  };
}
