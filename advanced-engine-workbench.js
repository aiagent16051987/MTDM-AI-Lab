import { createPID, dcMotorStep, integrateRigidBody2D, trapezoidalTrajectory } from "./robotics-advanced.mjs";
import { solveDCNetwork, simulateRCTransient } from "./electronics-advanced.mjs";
import { sliceRectangularPrism, estimateLumpedThermalStep } from "./manufacturing-advanced.mjs";
import { trainLogisticRegression, predictLogistic } from "./ai-engine.mjs";

const byId = id => document.getElementById(id);
const write = (id, value) => { const node = byId(id); if (node) node.textContent = value; };
const number = id => {
  const node = byId(id), value = Number(node?.value);
  if (!node || node.value.trim() === "" || !Number.isFinite(value)) throw new TypeError("Enter a finite numeric value for " + id);
  return value;
};
const show = (id, status, output, action) => {
  const button = byId(id);
  if (!button) return;
  button.addEventListener("click", () => {
    write(status, "RUNNING");
    try {
      const result = action();
      write(output, result);
      write(status, "PASS · MODEL EXECUTED");
    } catch (error) {
      write(output, "MODEL ERROR\n" + (error?.message || String(error)));
      write(status, "INPUT / MODEL ERROR");
    }
  });
};

show("runAdvancedRobotics", "advancedRoboticsStatus", "advancedRoboticsOutput", () => {
  const kp = number("advPidKp"), target = number("advPidTarget"), voltage = number("advMotorVoltage");
  const controller = createPID({ kp, ki: 0.15, kd: 0.01, min: -12, max: 12 });
  let state = { current: 0, omega: 0 }, pid = { output: 0 };
  for (let i = 0; i < 500; i++) {
    pid = controller.update(target, state.omega, 0.002);
    state = dcMotorStep(state, Math.max(-voltage, Math.min(voltage, pid.output)), { dt: 0.002 });
  }
  const trajectory = trapezoidalTrajectory({ distance: 1, maxVelocity: 0.5, maxAcceleration: 1, dt: 0.01 });
  const body = integrateRigidBody2D(
    { x: 0, y: 0, theta: 0, vx: 0, vy: 0, omega: 0 },
    { fx: 1, fy: 0.5, torque: 0.1 },
    { mass: 1, inertia: 0.2, dt: 0.01 }
  );
  return [
    "DC motor + bounded PID closed-loop demonstration",
    "Target speed: " + target.toFixed(3) + " rad/s",
    "Final speed: " + state.omega.toFixed(4) + " rad/s",
    "Armature current: " + state.current.toFixed(4) + " A",
    "Controller output: " + pid.output.toFixed(4) + " V",
    "1 m trajectory: " + trajectory.profile + " · " + trajectory.duration.toFixed(3) + " s · " + trajectory.points.length + " samples",
    "2D rigid body after 10 ms: x=" + body.x.toFixed(5) + " m, y=" + body.y.toFixed(5) + " m, θ=" + body.theta.toFixed(5) + " rad",
    "Limit: simplified planar / DC motor models; not hardware control or a validated motor datasheet model."
  ].join("\n");
});

show("runAdvancedElectronics", "advancedElectronicsStatus", "advancedElectronicsOutput", () => {
  const supply = number("advSupply"), r1 = number("advR1"), r2 = number("advR2");
  const dc = solveDCNetwork({
    nodes: 3, ground: 0,
    sources: [{ p: 1, n: 0, voltage: supply }],
    resistors: [{ p: 1, n: 2, ohms: r1 }, { p: 2, n: 0, ohms: r2 }]
  });
  const rc = simulateRCTransient({
    voltage: supply, resistance: r1, capacitance: number("advCap"),
    duration: 0.01, step: 0.0001
  });
  const end = rc.points.at(-1);
  return [
    "DC modified nodal analysis · " + dc.method,
    "V(node 1): " + dc.voltages[1].toFixed(6) + " V",
    "V(node 2): " + dc.voltages[2].toFixed(6) + " V",
    "Resistor branch currents: " + dc.resistorCurrents.map(item => item.current.toFixed(6) + " A").join(", "),
    "RC transient · τ = " + (rc.timeConstant * 1000).toFixed(4) + " ms",
    "Final simulated sample: " + end.voltage.toFixed(6) + " V at " + (end.time * 1000).toFixed(2) + " ms",
    "Limit: DC resistors / independent sources and ideal first-order RC transient; not a full nonlinear transient SPICE solver."
  ].join("\n");
});

show("runAdvancedManufacturing", "advancedManufacturingStatus", "advancedManufacturingOutput", () => {
  const result = sliceRectangularPrism({
    x: number("advPrintX"), y: number("advPrintY"), z: number("advPrintZ"),
    layerHeight: number("advLayer"), nozzle: 0.4, wallCount: 2, infill: number("advInfill")
  });
  const thermal = estimateLumpedThermalStep({
    temperature: 25, ambient: 22, power: 8, resistance: 2, capacitance: 50, dt: 1
  });
  return [
    "Rectangular-prism layer planning approximation",
    "Layers: " + result.layers,
    "Estimated extrusion volume: " + result.estimatedExtrudedVolumeMm3.toFixed(2) + " mm³",
    "Nominal bounding volume: " + result.nominalBoundingVolumeMm3.toFixed(2) + " mm³",
    "Estimated material utilization: " + (result.materialUtilization * 100).toFixed(2) + "%",
    "One-second lumped thermal step: " + thermal.temperature.toFixed(4) + " °C",
    "Limit: axis-aligned prism only; no mesh slicing, supports, toolpaths, G-code or spatial thermal FEM."
  ].join("\n");
});

show("runAdvancedAI", "advancedAIStatus", "advancedAIOutput", () => {
  const features = Array.from({ length: 40 }, (_, index) => [index - 20, Math.sin(index / 4)]);
  const labels = features.map(row => row[0] + 2 * row[1] > 0 ? 1 : 0);
  const model = trainLogisticRegression({ features, labels, learningRate: 0.15, epochs: 800, l2: 0.01 });
  const predictions = predictLogistic(model, [[-10, 0], [10, 0], [0, 0.9], [0, -0.9]]);
  const m = model.metrics;
  return [
    "Deterministic binary logistic-regression demonstration",
    "Synthetic samples: 40 · train: " + model.trainCount + " · holdout: " + model.testCount,
    "Epochs completed: " + model.epochsCompleted,
    "Holdout accuracy: " + (m.accuracy * 100).toFixed(2) + "%",
    "Precision: " + (m.precision * 100).toFixed(2) + "% · Recall: " + (m.recall * 100).toFixed(2) + "% · F1: " + m.f1.toFixed(4),
    "Confusion matrix [TN, FP, FN, TP]: " + [m.confusionMatrix.tn, m.confusionMatrix.fp, m.confusionMatrix.fn, m.confusionMatrix.tp].join(", "),
    "Sample predictions: " + predictions.map(p => p.label + " (" + (p.probability * 100).toFixed(1) + "%)").join(" · "),
    model.trainingNote
  ].join("\n");
});
