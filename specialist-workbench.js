import { runSpecialistAdapterSuite } from "./evolution-engine/specialist-adapters.mjs";

const button = document.getElementById("runSpecialistSuite");
const status = document.getElementById("specialistSuiteStatus");
const output = document.getElementById("specialistSuiteOutput");

if (button && status && output) {
  button.addEventListener("click", () => {
    button.disabled = true;
    status.textContent = "RUNNING";
    output.textContent = "Executing 21 deterministic specialist reference fixtures…";
    try {
      const report = runSpecialistAdapterSuite();
      const lines = [
        "SPECIALIST VALIDATION REPORT",
        "Adapters: " + report.adapterCount,
        "Passed: " + report.passed,
        "Failed: " + report.failed,
        "",
        ...report.results.map((item, index) =>
          String(index + 1).padStart(2, "0") + " · " +
          item.domain.toUpperCase() + " / " + item.workstream +
          " · " + item.status.toUpperCase() +
          (item.error ? " · " + item.error : "")
        ),
        "",
        "LIMITATIONS",
        ...report.limitations.map(item => "• " + item)
      ];
      output.textContent = lines.join("\n");
      status.textContent = report.failed === 0 && report.passed === 21
        ? "21 / 21 · PASS"
        : "VALIDATION FAILED";
    } catch (error) {
      status.textContent = "ERROR";
      output.textContent = "Specialist suite failed closed: " +
        (error?.message || String(error));
    } finally {
      button.disabled = false;
    }
  });
}
