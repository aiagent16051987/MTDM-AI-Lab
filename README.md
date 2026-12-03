# MTDM AI Lab

**Multi-Tech Digital Manufacturing & AI Laboratory**

A free, browser-based workspace for exploring selected engineering and emerging-technology concepts.

- **Live workspace:** https://aiagent16051987.github.io/MTDM-AI-Lab/
- **Source code:** https://github.com/aiagent16051987/MTDM-AI-Lab

## Available workspaces

- **Electronics:** selected SPICE netlist analyses, guided circuit experiments and a visual netlist builder.
- **IoT:** local synthetic sensor telemetry and optional MQTT demonstration.
- **AI:** browser-based classifier and selected neural-network experiments.
- **Robotics:** mobile-robot kinematics, path planning and selected dynamics/kinematics demonstrations.
- **Quantum:** introductory single- and two-qubit state-vector and gate demonstrations.
- **Nano:** simplified molecular-interaction models, including experimental 3D molecular-dynamics examples.
- **Additive manufacturing:** process overviews, 3D previews and approximate planning estimates.
- **Advanced Engineering:** selected robotics, electronics, manufacturing and AI numerical models.
- **Specialist validation:** 21 deterministic reference fixtures across Robotics, Electronics, Nano, Manufacturing and AI.

These are limited educational and exploratory tools. A passing reference fixture means only that its stated deterministic test completed; it does not mean that an engineering workstream is complete or independently qualified. Some advanced models are approximations. They are not substitutes for professional engineering software, laboratory measurements, validated scientific models, machine-specific planning tools or qualified review. Check each workspace's assumptions, units and limitations.

## Run locally

Requirements: Node.js 22+ and npm.

```bash
git clone https://github.com/aiagent16051987/MTDM-AI-Lab.git
cd MTDM-AI-Lab
npm install
npm run dev
```

To run the regression checks and create a production build:

```bash
npm test
npm run build
```

For the browser suite, install Chromium with `npx playwright install chromium`, then run `npm run test:e2e` after building the site.

## Automation and release

GitHub Actions runs the repository's regression, security/dependency, maintenance and browser checks. Pages deployment is a manual workflow: it requires an explicit human `release_approved` confirmation and successful build and browser-audit jobs on `main`. Automated maintenance can evaluate deterministic reference models and stage bounded changes for review; it does not have unrestricted source execution, hardware control, automatic merge or automatic production-release authority.

A green build or browser run validates only the tested software paths. It does not establish scientific accuracy, production readiness, physical safety or engineering certification.

## Privacy and responsible use

The core site is statically hosted and browser computations run on the visitor's device. Some optional features use public third-party libraries or services; for example, public MQTT brokers are not private. Do not enter secrets, credentials, personal data or confidential research into public demonstrations or services.

Use outputs for learning and preliminary exploration only. Do not use them alone for safety-critical, medical, biological, industrial or other high-consequence decisions, and do not connect educational simulations directly to physical equipment.

See [Safety and Responsible Use](./RESEARCH_SAFETY.md) and [Contributing](./CONTRIBUTING.md).

## Licence and attribution

The source code is provided under the [MIT License](./LICENSE). Preserve the licence and copyright notice in copies or substantial portions of the software. Third-party components and materials remain subject to their own licences and terms.

**Project:** MTDM AI Lab  
**Original project maintainer:** [@aiagent16051987](https://github.com/aiagent16051987)
