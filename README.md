# Duell

1. Alle Dateien in ein neues Repo laden (Branch main).
2. Settings → Pages → Source: GitHub Actions.
3. Actions → Pages → Run workflow.

Neue Karten: Workflow erneut starten, dann in der App „Karten aktualisieren“.
Quellcode: src/. Engine und Skripte: ocgcore / Project Ignis (AGPL).

Neu bauen: npm i ocgcore-wasm esbuild && npx esbuild src/duel.js --bundle --minify --format=iife --loader:.wasm=base64 --external:module --outfile=site/app.js
