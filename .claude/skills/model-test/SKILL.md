---
name: model-test
description: >
  Tilføj et komplet, konsistent test-batteri til tests/model-validation.html
  for en fysiologisk model i T1D-simulatoren. Brug denne skill når brugeren
  beder om at "lave model tests for X", "tilføje tests for [model]",
  "teste [fænomen] i model validation", eller når en nyligt tilføjet
  fysiologisk model mangler validerings-tests. Skillen sikrer ens varighed,
  y-akser, farver, tids-akse-mærkning og gruppering på tværs af tests, og
  tilføjer nødvendige `phys.<X>Enabled`-flags i js/simulator.js så test kan
  isolere ét fænomen ad gangen. Skillen kører kun manuelt (brugeren beder
  eksplicit om det) — ikke proaktivt.
---

<!-- AI-COMMON-REDIRECT: projects/t1d-simulator/skills/model-test/SKILL.md -->

# Skill source in AI common

This is discovery metadata and a portable reference only. Read the complete authoritative instructions at `~/.ai-common/projects/t1d-simulator/skills/model-test/SKILL.md` before using this skill. Portable fallback: [canonical SKILL.md](../../../../../AI common/projects/t1d-simulator/skills/model-test/SKILL.md).

Resolve skill-relative references and scripts from the canonical skill directory. Resolve project data/code paths against the current working project's root, not AI common. Edit only the canonical source; do not add workflow instructions here. Existing variants are intentionally preserved pending later cleanup.
