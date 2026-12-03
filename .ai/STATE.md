# State — TaskNudge
Updated: 2026-12-04 05:30 by claude-desktop/opus-5.5
Active: none

## Goal
Open-source Google Sheet (Apps Script, no server) that sends Telegram task reminders to assignees:
🔔 checkbox per row, Smart/custom schedules, repeat tasks as rows, ✅/⏳/💤 buttons, optional owner alerts. MIT, English.

## Status
- done: TaskNudge 1.0.0 code in src/ (T-002, T-003), install/ paste bundle, browser simulator
- done: docs (README, SETUP, INSTALL, FAQ, TESTING, CONTRIBUTING, CHANGELOG, LICENSE)
- done: 36/36 tests (Node fakes of Google + Telegram); simulator click-through in the browser
- not done: any test in a real Google Sheet with a real bot (T-001 → docs/TESTING.md)
- not done: template sheet + /copy link, GitHub repo/release, screenshots (T-004; need the user's accounts)

## Next
1. User: run docs/TESTING.md in a real sheet with a test bot (paste install/ files, ~30 min + 24 h check)
2. Fix whatever the real run finds; record results in T-001 Test report and CHANGELOG
3. Create the template sheet (docs/INSTALL.md B), put its /copy link in README step 1, set TN.HELP_URL
4. Create GitHub repo, push, tag v1.0.0, attach install/; add screenshots/GIF to README
5. Later ideas: daily digest to owner (T-003 open item), more languages, Marketplace add-on (removes "unverified")

## Blockers / open questions
- Real-world unknowns: installable onEdit from the Sheets phone apps (fallback: 15-min full run),
  real tick duration and daily trigger minutes on a free account, exact consent-screen wording

## Key paths & commands
- src/ (code) · install/ (generated, commit) · test/ · tools/ · docs/
- `npm test` (Node 22+) · `npm run demo` (127.0.0.1:5178, launch config "tasknudge-demo") · `npm run build`
- Simulator demo token is a fake test value in test/harness.js; real tokens never go in files
