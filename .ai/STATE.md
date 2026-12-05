# State — TaskNudge
Updated: 2026-12-05 11:45 by claude-desktop/opus-5.5
Active: none

## Goal
Open-source Google Sheet (Apps Script, no server) that sends Telegram task reminders to assignees:
🔔 checkbox per row, Smart/custom schedules, repeat tasks as rows, ✅/⏳/💤 buttons, optional owner alerts. MIT, English.

## Status
- done: TaskNudge 1.0.0-beta.1 code in src/ (T-002, T-003), install/ paste bundle, browser simulator, docs
- done: 36/36 tests (Node fakes of Google + Telegram); simulator click-through in the browser
- done: public repo github.com/farukEncoded/tasknudge, CI, issue templates, pre-release v1.0.0-beta.1 (D-018)
- done: beginner README (install steps 1–5, setup 6–9), 2-file paste install via @OnlyCurrentDoc (D-019),
  simple GitHub description
- in progress: user's real-sheet test (docs/TESTING.md): phase 1 (install) passed 2026-12-05; phases 2–3 next
- not done: template sheet + /copy link in README (needs user's Google account), screenshots
- proposed, not approved: optional "Due time" column + "N min before" reminders (user asked if possible)

## Next
1. User finishes real-sheet test phases 2–3 (bot + people → tasks, buttons, phone); fix findings
2. Confirm the 2-file install's consent screen in a fresh sheet (TESTING.md phase 1, D-019)
3. Record results in T-001 Test report and CHANGELOG; then cut v1.0.0-beta.2 (beta.1 assets predate D-019)
4. Create the template sheet (README "Give it to your team"), put its /copy link at the top of README
5. Release v1.0.0 (drop beta note, bump TN.VERSION + package.json, npm run build, tag)
6. Later ideas: due-time reminders, daily digest to owner, more languages, Marketplace add-on

## Blockers / open questions
- Real-world unknowns: installable onEdit from the Sheets phone apps (fallback: 15-min full run),
  real tick duration and daily trigger minutes on a free account, consent screen with @OnlyCurrentDoc

## Key paths & commands
- src/ (code) · install/ (generated, commit) · test/ · tools/ · docs/ · .github/ (CI, issue templates)
- `npm test` (Node 22+) · `npm run demo` (127.0.0.1:5178) · `npm run build` · `git push` to origin main
- README install links point to raw.githubusercontent.com/.../main/install/ (main must stay installable)
- Repo git email is the GitHub noreply address (repo-local config); never commit with a personal email
