# Felt

Six-seat, play-money no-limit Texas Hold’em practice. Play against five computer opponents, review decisions, follow an experimental practice rating and try three daily river challenges.

[Play the demo](https://corbiecraig.github.io/felt-poker/)

This is an experimental prototype. Coaching uses sampled opponent models, not validated GTO solutions. The rating is not a calibrated competitive Elo. Daily puzzles are exact only for their specified ranges. No real-money wagering, accounts, payments or commercial solver API is connected. Progress is stored in this browser and can be lost if storage is cleared; unfinished hands are not restored.

## Run locally

Requires Python 3 and Node.js for verification; no package installation is needed.

```sh
python3 scripts/build-site.py
python3 -m http.server 8080 --directory docs
```

Open http://localhost:8080. Build output is `docs/index.html`; modular source is under `work/visuals`.

## Checks

```sh
node work/visuals/test-poker-engine.cjs
node work/visuals/test-poker-intelligence.cjs
node work/visuals/test-poker-feedback.cjs
node work/visuals/test-poker-all-in.cjs
node work/visuals/test-poker-daily.cjs
node work/visuals/test-poker-coach.cjs
```

These check rules, calculations, information isolation and scoring behavior. They do not establish strategic optimality. Some checks regenerate measurement reports under `outputs`.

## Research and assets

See [strategy evidence](outputs/Poker-strategy-evidence.html) and [source register](outputs/Research-source-register.json). External datasets, books and solver code are not bundled. Source links do not imply a commercial license or endorsement. Opponent portraits are generated fictional illustrations; the generation brief is included.

The source is publicly viewable. No open-source license is granted in this initial release.
