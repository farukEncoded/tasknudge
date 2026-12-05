# State — TaskNudge
Updated: 2026-12-05 by claude-desktop/opus-5.5
Active: none

## Goal
Open-source Google Sheet (Apps Script, no server) that sends Telegram task reminders to assignees:
🔔 checkbox per row, Smart/custom schedules, repeat tasks as rows, ✅/⏳/💤 buttons, optional owner alerts. MIT, English.

## Status
- done: TaskNudge 1.0.0-beta.1 code in src/ (T-002, T-003), install/ paste bundle, browser simulator, docs
- done: 36/36 tests (Node fakes of Google + Telegram); simulator click-through in the browser
- done: public repo github.com/farukEncoded/tasknudge, CI, issue templates, pre-release v1.0.0-beta.1 (D-018)
- in progress: user's real-sheet test (docs/TESTING.md): phase 1 (install) passed 2026-12-05; phases 2–3 next
- not done: template sheet + /copy link in README (needs user's Google account), screenshots

## Next
1. User finishes real-sheet test phases 1–3 (install → bot + people → tasks, buttons, phone); fix findings
2. Record results in T-001 Test report and CHANGELOG; check SETUP.md permission wording against real screen
3. Create the template sheet (docs/INSTALL.md B), put its /copy link in README step 1
4. Release v1.0.0 (drop beta note in README, bump TN.VERSION + package.json, npm run build, tag)
5. Later ideas: daily digest to owner (T-003 open item), more languages, Marketplace add-on

## Blockers / open questions
- Real-world unknowns: installable onEdit from the Sheets phone apps (fallback: 15-min full run),
  real tick duration and daily trigger minutes on a free account, exact consent-screen wording

## Key paths & commands
- src/ (code) · install/ (generated, commit) · test/ · tools/ · docs/ · .github/ (CI, issue templates)
- `npm test` (Node 22+) · `npm run demo` (127.0.0.1:5178) · `npm run build` · `git push` to origin main
- Repo git email is the GitHub noreply address (repo-local config); never commit with a personal email
