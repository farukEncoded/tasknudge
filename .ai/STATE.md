# State — Sheet Task Reminder (working name)
Updated: 2026-12-04 04:25 by claude-desktop/opus-5.5
Active: none

## Goal
Open-source Google Sheet template: tasks (ID, task, assignee, due, status, notes) + a 🔔 checkbox that starts
Telegram reminders to the assignee on a standard or custom interval. Simple, lightweight, no server.

## Status
- done: plan written (docs/PLAN.md), decisions D-001…D-010 proposed, tasks T-001…T-004 written
- not started: any code, the template sheet, the test bot

## Next
1. User answers the open questions in docs/PLAN.md §11 (default Repeat mode, buttons in MVP?, owner notices, name, language)
2. T-001 spike: verify mobile onEdit, getUpdates polling, invite deep links, tick runtime, what a sheet copy carries over
3. T-002 MVP v0.1
4. T-003 Telegram buttons + owner notices (v0.2)
5. T-004 docs, template copy link, GitHub release (v1.0)

## Blockers / open questions
- D-001…D-010 are planner proposals; user has not confirmed them yet
- Does installable onEdit fire from the Sheets mobile apps? (community reports say yes, no official doc; T-001)
- Product name and license (MIT proposed)

## Key paths & commands
- docs/PLAN.md: product + architecture spec
- .ai/tasks/T-001…T-004: phase tasks with acceptance criteria
- Commands TBD in T-002 (clasp push, npm test)
