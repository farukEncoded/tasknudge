# Handoff — 2026-12-05 11:45 from claude-desktop/opus-5.5 (executor) → next: anyone (user first)
Task: T-004 (in progress), T-001 (open: real-world check)   Result: partial

Did:
- Rewrote README.md as a beginner guide: what it looks like, what you need, Install steps 1–5 (sheets.new,
  Apps Script, paste TaskNudge.gs, add Sidebar, save), Set up steps 6–9 (permissions, BotFather, people,
  first task), "Using it" table, "Give it to your team" (/copy template), Good to know, Help, Developers.
- Install is now 2 files: `/** @OnlyCurrentDoc */` at the top of src/Config.js keeps auto-detected scopes
  to the same four (D-019). appsscript.json is an optional step in INSTALL.md A. Bundle test checks it.
- Aligned docs/INSTALL.md (A, B step 2, C), docs/SETUP.md (step 1 link, "Select all" checkboxes),
  docs/TESTING.md phase 1 (2-file install + consent check), CHANGELOG Unreleased, tools/build.js comment.
- GitHub: new repo description; v1.0.0-beta.1 release notes now point to the README (its assets predate
  D-019, so with those files appsscript.json is still needed).

Next:
- Guide real-sheet phases 2–3; record in T-001. First check the consent screen of a 2-file install.
- After the test: v1.0.0-beta.2 release with current install/ files, then template /copy link, v1.0.0.
- Due-time ("30 min before") reminders: designed in chat, waiting for the user's go-ahead.

Watch out:
- README links install files from main via raw.githubusercontent.com: keep main installable.
- After any src/ change: npm run build (bundle test fails otherwise), commit install/, push.
- Never ask for or handle the user's bot token; they paste it into the Setup panel themselves.
- Shell heredocs through Python mangle "\n" in JS strings here; use the Edit tool or node scripts.
- Some docs are CRLF on disk; node edit scripts normalise to LF first (.gitattributes is LF).

Files touched: README.md, docs/INSTALL.md, docs/SETUP.md, docs/TESTING.md, CHANGELOG.md, src/Config.js,
test/bundle.test.js, tools/build.js, install/TaskNudge.gs, .ai/*
