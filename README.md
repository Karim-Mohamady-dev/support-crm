# Resolve — Support CRM Dashboard

An original customer support desk dashboard, written from scratch in
React 19 + TypeScript + Vite + Tailwind CSS v4. All code, copy, and demo
content in this project is original.

## Honest note on the source

This project was inspired by a Code & Chill Facebook reel whose partial
title was "Support CRM Dashboard". Only the partial title was visible —
Facebook's login wall blocked watching the video itself — so this is
**not a frame-by-frame copy**. It is a faithful interpretation of that
kind of dashboard (a customer support desk) rebuilt in a clean modern
house style under the original brand name "Resolve".

## What it does

- **Ticket queue** — 12 demo tickets, each with id, customer, subject,
  channel (Email / Chat / Phone), priority (Low / Medium / High /
  Urgent), status (Open / In progress / Resolved), created time and an
  SLA deadline derived from its priority (Urgent 4h, High 8h, Medium
  24h, Low 48h). Clicking a ticket opens its detail view.
- **Ticket detail & replies** — full conversation thread with customer
  and agent messages and timestamps. The **Reply box** appends a real
  reply to the thread, updates the ticket's last-response time, sets a
  first-response time if the ticket had none, and moves an Open ticket
  to In progress. A "Resolve this ticket with this reply" checkbox
  closes the ticket, recomputing open-ticket counts, CSAT and average
  response time live.
- **Assign & status advance** — each ticket has an agent picker
  (assign / reassign to one of 5 agents) and an Advance button
  (Open → In progress → Resolved; Resolved tickets can be reopened).
- **SLA breach flags** — tickets past their SLA deadline (and still
  open) are flagged red; tickets due within 1 hour are flagged amber.
  The breach count in the stats row is computed live.
- **CSAT** — headline score computed live from seeded satisfaction
  ratings, with a hand-drawn rating breakdown (5–1 stars) and average
  rating.
- **Agent performance** — per agent: assigned tickets, resolved count,
  average first-response time and CSAT, all computed live from the
  ticket data.
- **Filters** — by status, priority and channel, each shown as chips
  with live counts, plus text search across subject and customer.
- **New-ticket form** — customer name, channel, priority, subject and
  message, with validation (all fields required, message at least 10
  characters). Submitting adds a real ticket to the queue with its own
  SLA deadline.
- **Bilingual EN / عربي** — full language toggle (saved in
  `localStorage` under `support-crm-lang`); switches the whole UI to
  Arabic with RTL layout.
- **Reset demo data** — restores the original demo state.

Ticket changes, replies, assignments and new tickets persist in
`localStorage` (keys prefixed `support-crm-`); changes are stored only
in the visitor's own browser — nothing is sent anywhere.

## Demo data

All customers, agents, tickets and figures are **fictional sample data**
for a made-up brand ("Resolve"), set on a fixed demo day, 27 November
2026, 14:30 EET, so SLA math is deterministic. The footer labels the
page as demo data.

## Verified totals (computed by script from `src/data/seed.json`)

- Total tickets: **12** — Open **4**, In progress **3**, Resolved **5**
- SLA breached: **3** (T-1041, T-1040, T-1038); at risk (due within 1h): **1** (T-1042)
- CSAT: **80%** — 4 satisfied of 5 rated (ratings 5, 4, 5, 3, 4; average 4.2/5;
  distribution 5★: 2, 4★: 2, 3★: 1, 2★: 0, 1★: 0)
- Average first response: **22.2 min** (11 tickets with a first reply; 244 min total)
- Agent performance (assigned / resolved / avg response / CSAT):
  - Layla Hassan: 2 / 1 / 29 min / 100%
  - Omar Farouk: 1 / 1 / 18 min / 100%
  - Sara Nasser: 2 / 2 / 38.5 min / 50%
  - Karim Adel: 2 / 1 / 9 min / 100%
  - Mona Saad: 1 / 0 / 15 min / no ratings yet

## How to run

```bash
npm install
npm run build   # tsc -b && vite build
npm run dev     # local dev server
```

## Tech

React 19, TypeScript (strict), Vite 8, Tailwind CSS v4
(`@tailwindcss/vite` registered alongside `react()` in `vite.config.ts`),
Phosphor icons, hand-drawn SVG/CSS charts (no chart library), motion
limited to transform/opacity with `prefers-reduced-motion` respected.
