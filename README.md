# Felt

Six-seat, play-money no-limit Texas Hold’em practice. Play against five computer opponents, review decisions, follow an experimental practice rating and try three daily river challenges.

[Play the demo](https://felt-web-production.up.railway.app/)

This is an experimental prototype. Coaching uses sampled opponent models, not validated GTO solutions. The rating is not a calibrated competitive Elo. Daily puzzles are exact only for their specified ranges. No real-money wagering, payment check or commercial solver API is connected. Buildr supplies sign-in; game progress remains local. Progress is stored in this browser and can be lost if storage is cleared; unfinished hands are not restored.

## Run locally

Requires Python 3 and Node.js for verification; no package installation is needed.

```sh
python3 scripts/build-site.py
node server.cjs
```

Open http://localhost:8080. The protected game is `dist/index.html`; `docs/index.html` redirects GitHub Pages to Railway. Modular source is under `work/visuals`.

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

## Buildr sign-in

The Railway server checks Buildr sign-in and active organization membership before serving the game. This is not paid-product entitlement verification. OAuth uses authorization code + PKCE, state bound to a secure browser cookie, and server-side tokens. The registered redirect is `https://felt-web-production.up.railway.app/`; local testing of real OAuth needs a separately registered localhost client/redirect. Sessions are temporary in-memory state and require sign-in again after a restart. No database, client secret or Buildr operator API key is used.

GitHub Pages redirects to Railway. The source remains public, so anyone can run an independent copy; the gate protects this hosted demo only. An already loaded game runs in the browser until reload. Use `node test-buildr-auth.cjs` for mocked authentication/security checks.
