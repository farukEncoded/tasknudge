# Handoff — 2026-12-04 05:30 from claude-desktop/opus-5.5 (planner + executor) → next: anyone (user first)
Task: T-002, T-003 (done), T-004 (in progress), T-001 (open: real-world check)   Result: partial

Did:
- Built TaskNudge 1.0.0 in src/: tabs + Setup panel, bot connect, invite links, 🔔 sending, Smart and custom
  schedules, repeat rows, Telegram buttons, owner alerts (grouped), Activity, copy detection, timer fast path.
- Tests: 36/36 (`npm test`): real src/ in Node vm with fakes of SpreadsheetApp, ScriptApp, Properties, Lock,
  UrlFetch, Utilities, HtmlService, Telegram and a fake clock.
- Simulator (`npm run demo`) and clicked the full flow in the browser pane; fixed 5 issues found there.
- install/ bundle (`npm run build`, test checks it is fresh) and all docs.

Next:
- Run docs/TESTING.md in a real Google Sheet with a test bot. Start: docs/INSTALL.md section A.
- Then T-004: template sheet + /copy link in README, TN.HELP_URL, GitHub repo + v1.0.0 release, screenshots.

Watch out:
- Nothing has touched real Google or Telegram yet. Consent-screen wording in SETUP.md is from memory.
- After any src/ change run `npm run build` (bundle test fails otherwise) and commit install/.
- Shell heredocs through Python mangle "\n" in JS strings on this machine; use the Edit tool or node scripts.
- `cd` in bash triggers an fnm error here; run commands from the project root without cd.
- Parent folder ../AGENTS.md (MemoryArt) does not apply; parent package.json is ESM, ours is commonjs.

Files touched: src/*, install/*, test/*, tools/*, docs/*, README.md, LICENSE, CHANGELOG.md, CONTRIBUTING.md,
AGENTS.md, package.json, .gitignore, .clasp.json.example, .claude/launch.json, .ai/*
