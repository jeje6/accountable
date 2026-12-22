# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design for the MVP. The technology is in `docs/TECH_STACK.md`; the look follows the brand skill and the chosen mockup, `docs/mockups/mockup-3-journee.html` (section 5, « Chosen mockup »). Where the spec makes a decision the intent leaves open, it says so with **Decision**.

## Concerns

All settled on 22/12/2026. The spec follows the decision given for each one.

1. **Deleting a contact whose activities are also on a deal.** The intent says an activity logged on a deal is also linked to its main contact, and that deleting a contact deletes their activities. Read literally, deleting a contact would also remove those activities from the deal's timeline, which loses deal history. **Decision:** deleting a contact deletes the activities linked only to them; an activity also linked to a deal stays on the deal, with no contact. The delete confirmation says so.
2. **Automatic stage-change entries.** The intent says activities can be edited and deleted, and that stage changes create a timeline entry by themselves. **Decision:** stage-change entries are read-only (no edit, no delete, no follow-up), so the history stays truthful. They are linked to the deal and to its main contact at the time of the move, so they also show in the contact's timeline.
3. **What the sales funnel counts.** "How much value reaches each stage" can mean the value sitting in each stage now, or the value that has reached at least that stage. **Decision:** each funnel step shows the value of deals currently at that stage or further along, Won included; Lost deals are left out, because a lost deal's furthest stage isn't recorded reliably. A small note under the funnel says this.
4. **Six columns on a laptop screen.** **Decision, from the chosen mockup:** six columns of equal width, at least 178 px each, which all fit on a 1 440 px screen. On narrower screens the board scrolls sideways, with the page header and board totals fixed. Won and Lost columns show their own totals, but the board's totals count open deals only (New to Negotiation), as the intent asks.
5. **Fonts with no internet connection.** The brand fonts come from Google Fonts, but the app must work offline. **Decision:** bundle them with the `@fontsource` npm packages, so nothing is loaded from the internet at run time.
6. **Sample data dates.** Fixed dates would make the sample data look stale after a few weeks. **Decision:** the seed creates dates relative to the day it runs (deals won over the past 11 months, follow-ups due this week, and so on). Data that has been in use for a while ages normally; `npm run seed` brings it back to fresh.
7. **Deal, organization and contact consistency.** The intent doesn't say whether a deal's main contact must work at the deal's organization. **Decision:** a deal needs an organization; its main contact is optional and the picker lists only that organization's contacts. A contact's organization is optional, so a lead can be entered before their company is known. If a contact later moves to another organization, their deals keep them as main contact.
8. **Where the brand skill lives.** The brand skill is in the parent folder (`../.claude/skills/brand`), outside this repo. A session started inside `accountable/`, like the fresh session that builds from the plan, won't find it. **Decision:** it is copied into `accountable/.claude/skills/brand/`, to be committed with this spec.
9. **Current branch.** The course instructions start Day 3 on a branch called `mvp`. **Decision:** the work is on `mvp`.

## 1. Scope

The MVP is a complete sales CRM for one salesperson on their own computer, in French, in light mode, for laptop and desktop screens.

In scope: the five sections (Tableau de bord, Organisations, Contacts, Affaires, Pipeline), the four kinds of record, sample data, persistence across refreshes and restarts, a reset command.

Out of scope, as in the intent: sign-in and several users, dark mode, AI features, email/calendar/phone integrations, other currencies, reports beyond the dashboard, tags and custom fields, changing the pipeline stages, import and export.

## 2. Requirements

Each requirement has an ID so the plan and tests can refer to it. "Success n" points to the intent's success criteria.

### 2.1 Running the app (Success 1, 2)

- **R-RUN-1** `npm run dev` starts the backend and the frontend together on Mac, Linux and Windows, and prints the address to open. Opening it lands on the dashboard.
- **R-RUN-2** The first start with no database creates one and fills it with the sample data.
- **R-RUN-3** `npm run seed` deletes all data and puts the sample data back. It works whether or not the app is running; the page shows the new data on its next load.
- **R-RUN-4** Nothing is loaded from the internet at run time (fonts, scripts, images all bundled).
- **R-RUN-5** Every change is saved to the database as soon as it is made and is still there after a refresh and after a restart.
- **R-RUN-6** `npm test` runs all unit and end-to-end tests against a separate test database and never touches the user's data.

### 2.2 Tables (Success 2, 3)

Organizations, contacts and deals each have a table with:

- **R-TBL-1** A search box that filters rows as you type, case- and accent-insensitive (« negociation » finds « Négociation »), across the table's text columns.
- **R-TBL-2** Sorting by clicking a column heading: ascending, then descending, then back to the default order. An arrow shows the current sort.
- **R-TBL-3** A « Nouveau … » button that opens a form to add a record.
- **R-TBL-4** Edit and delete actions on each row. Clicking the row elsewhere opens the record's page.
- **R-TBL-5** Delete asks for confirmation in a dialog that names the record and says what happens to linked records, with counts, for example: « Supprimer l'organisation Dupont SA ? Ses 3 contacts, 2 affaires et 14 activités seront aussi supprimés. »
- **R-TBL-6** An empty state when the search finds nothing (« Aucun résultat pour “…” »).

Columns and default order:

| Table | Columns | Default order |
|---|---|---|
| Organisations | Nom, Secteur, Site web, Contacts (count), Affaires ouvertes (count), Valeur ouverte | Nom A→Z |
| Contacts | Nom, Organisation, Poste, E-mail, Téléphone, Statut | Nom A→Z |
| Affaires | Nom, Organisation, Contact principal, Étape, Valeur, Probabilité, Date de clôture | Date de clôture, soonest first |

- **R-TBL-7** The contacts table has a status filter above it: Tous, Prospect, Qualifié, Client, with a count on each. It combines with the search.
- **R-TBL-8** In the deals table, an open deal (New to Negotiation) whose close date is before today is « En retard »: its close date shows in dark Raspberry (`--raspberry-text`) with a « En retard » badge.

### 2.3 Delete rules (Success 2)

- **R-DEL-1** Deleting an organization deletes its contacts, its deals, and every activity linked to any of them.
- **R-DEL-2** Deleting a contact deletes the activities linked only to them. Activities also linked to a deal stay on the deal with no contact (Concern 1). Their deals stay, with no main contact.
- **R-DEL-3** Deleting a deal deletes its activities, including its stage-change entries.
- **R-DEL-4** The backend applies these rules in one transaction; the frontend never deletes linked records itself.

### 2.4 Record pages (Success 3, 5)

- **R-PAGE-1 Organization page:** its details, its contacts (a small table), its deals (a small table, late ones marked), and buttons to edit, delete, add a contact here and add a deal here.
- **R-PAGE-2 Contact page:** details, status badge, a link to their organization, their deals, and their timeline. A « Journaliser une activité » button.
- **R-PAGE-3 Deal page:** details (organization, main contact, stage, value, probability, expected revenue, close date, late badge), a stage selector, and its timeline. A « Journaliser une activité » button.
- **R-PAGE-4 Timeline:** every activity for the record, newest first by « date de l'activité ». Each entry shows its type icon, description, date, the other linked record (deal or contact) as a link, and its follow-up with a done checkbox if it has one. User activities have edit and delete; stage-change entries don't (Concern 2).
- **R-PAGE-5** A contact's timeline includes activities logged on their deals while they were the main contact, since those are linked to them.

### 2.5 Deals and stages (Success 4, 5)

- **R-DEAL-1** Stages, in order: Nouveau, Qualifié, Proposition, Négociation, Gagné, Perdu. Open stages are the first four.
- **R-DEAL-2** Usual probabilities: Nouveau 10 %, Qualifié 25 %, Proposition 50 %, Négociation 75 %, Gagné 100 %, Perdu 0 %.
- **R-DEAL-3** A new deal takes its stage's usual probability unless one is entered in the form.
- **R-DEAL-4** When a deal changes stage, by any route (drag on the board, stage selector, edit form), its probability becomes the new stage's usual probability. If the same edit sets both a new stage and a probability, the probability entered wins.
- **R-DEAL-5** A probability changed by hand is kept until the next stage change. Moving a card within its own column is not a stage change.
- **R-DEAL-6** A stage change adds a read-only entry « Passé de Proposition à Négociation » to the deal's timeline (and its main contact's, if any), dated now, and it shows in the dashboard's recent activity.
- **R-DEAL-7** Moving to Gagné or Perdu doesn't change the close date.
- **R-DEAL-8** Expected revenue of a deal = value × probability. Value is in US dollars, at least 0, with cents.
- **R-DEAL-9** A deal is late when it is in an open stage and its close date is before today (local date).

### 2.6 Pipeline (Success 4)

- **R-PIPE-1** One column per stage, in stage order, each card showing name, organization, value, probability, close date and a late badge.
- **R-PIPE-2** Dragging a card to another column changes its stage (with R-DEAL-4 and R-DEAL-6). Dragging within a column changes its place. A card can be dropped at any position, and stays exactly there, also after a refresh.
- **R-PIPE-3** Each column header shows its deal count, total value and expected revenue. The board header shows total value and expected revenue of open deals.
- **R-PIPE-4** All totals update as soon as the card is dropped, before the server replies (optimistic update). If the server refuses, the card goes back and a message says the move failed.
- **R-PIPE-5** Each column has a « + » button that opens the new-deal form with that stage chosen; the new deal goes to the top of the column.
- **R-PIPE-6** Late cards stand out: a light Raspberry card background, the close date in dark Raspberry and a « En retard » badge.
- **R-PIPE-7** Dragging works with the mouse and, for accessibility, with the keyboard (as the drag-and-drop library allows).

### 2.7 Activities and follow-ups (Success 5, 6)

- **R-ACT-1** From a contact or deal page, « Journaliser une activité » opens a form: type (Note, Appel, E-mail), description (required), date and time (default now), optional follow-up date.
- **R-ACT-2** An activity logged on a deal is linked to the deal and to its main contact at that moment, if there is one. Logged on a contact, it is linked to the contact only; the form can optionally link one of the contact's deals.
- **R-ACT-3** Activities can be edited (all fields above) and deleted, with confirmation.
- **R-ACT-4** A follow-up is open until marked done. It can be marked done from the timeline or the dashboard, and unmarked from the timeline.
- **R-ACT-5** An open follow-up is « En retard » if its date is before today, « Aujourd'hui » if today, otherwise « À venir ».

### 2.8 Dashboard (Success 6, 8)

- **R-DASH-1 Key figures:** open pipeline value, expected revenue of open deals and revenue won this month in three tiles on the top row; number of overdue follow-ups and number of late deals at the top of the follow-ups panel.
- **R-DASH-2 Revenue won (line chart):** revenue won per month for the last 12 months up to and including the current month, by each won deal's close date. Months with nothing show 0.
- **R-DASH-3 Deals won (bar chart):** number of deals won per month, same 12 months.
- **R-DASH-4 Pipeline visual:** a horizontal funnel of the stages Nouveau to Gagné, with the value reaching each stage as defined in Concern 3, and the count of deals.
- **R-DASH-5 Pipeline by stage:** a stacked bar of open value by stage, with expected revenue beside it.
- **R-DASH-6 Follow-ups:** open follow-ups, overdue first then soonest, each with its contact/deal link and a done checkbox. Grouped as « En retard », « Aujourd'hui », « Cette semaine » (next 7 days), « Plus tard » (collapsed).
- **R-DASH-7 Recent activity:** the 10 newest activities, stage changes included, by activity date.
- **R-DASH-8** All figures come from the backend's dashboard endpoint and reflect the latest data each time the dashboard opens, including a deal just marked won or a new follow-up.

### 2.9 Language and formats (Success 7)

- **R-L10N-1** Every label, message, button, empty state, error, tooltip and the sample data text are in French.
- **R-L10N-2** Dates: `JJ/MM/AAAA` (`22/12/2026`); with a time, `22/12/2026 14:30`. Months on chart axes: « janv. 26 ».
- **R-L10N-3** Amounts: French number format in US dollars, `1 234,56 $US`, via `Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'USD' })`. Key figures, chart labels, pipeline cards and column totals may drop the cents (`1 235 $US`) or abbreviate (`12,5 k$US`) but always show the currency.
- **R-L10N-4** Percentages: `75 %`.
- **R-L10N-5** Date inputs accept and show `JJ/MM/AAAA`; the API uses ISO 8601.
- **R-L10N-6** French typography: a no-break space before `:`, `%`, `$US`; « guillemets » for quotes.

### 2.10 Quality (Success 8, 9)

- **R-QA-1** No errors or warnings in the browser console on any screen or action.
- **R-QA-2** Forms validate before saving and say what is wrong next to the field (« Le nom est obligatoire »). Server errors show as a short message, never a stack trace.
- **R-QA-3** Every action shows feedback within 100 ms: a toast after save or delete (« Affaire enregistrée »).
- **R-QA-4** The app works from 360 px wide (phone) up. At 1 280 px and above the layout is the mockup's. Below, the menu becomes an icon strip, then a tab bar at the bottom of a phone; tables become cards, with buttons to sort; panels stack; on a touch screen a long press lifts a pipeline card.
- **R-QA-5** Before it is called done, someone uses every section and action above in a real browser and checks each screen by eye.

## 3. Data model

SQLite, through SQLAlchemy Core. IDs are integers. Timestamps are stored in UTC ISO 8601; dates without time (close date, follow-up date) as `YYYY-MM-DD`.

### organizations
| Column | Type | Notes |
|---|---|---|
| id | int PK | |
| name | text, required | unique, case-insensitive |
| website | text | optional |
| industry | text | optional, free text (sample data uses about 8 sectors) |
| notes | text | optional |
| created_at, updated_at | timestamp | |

### contacts
| Column | Type | Notes |
|---|---|---|
| id | int PK | |
| first_name, last_name | text | last name required |
| email | text | optional, checked for format |
| phone | text | optional, free format |
| job_title | text | optional |
| organization_id | int FK → organizations, ON DELETE CASCADE | optional |
| status | text | `lead`, `qualified`, `customer`; default `lead` |
| created_at, updated_at | timestamp | |

### deals
| Column | Type | Notes |
|---|---|---|
| id | int PK | |
| name | text, required | |
| organization_id | int FK → organizations, ON DELETE CASCADE | required |
| contact_id | int FK → contacts, ON DELETE SET NULL | optional |
| stage | text | `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` |
| value_cents | int | US cents, ≥ 0 |
| probability | int | 0–100 |
| close_date | date | required |
| position | int | order within its stage column, 0 at the top |
| created_at, updated_at | timestamp | |

### activities
| Column | Type | Notes |
|---|---|---|
| id | int PK | |
| type | text | `note`, `call`, `email`, `stage_change` |
| contact_id | int FK → contacts | optional; deletion handled per R-DEL-2 |
| deal_id | int FK → deals, ON DELETE CASCADE | optional |
| description | text, required | for `stage_change`, the French sentence |
| from_stage, to_stage | text | only for `stage_change` |
| occurred_at | timestamp | « date de l'activité » |
| follow_up_date | date | optional |
| follow_up_done | bool | default false |
| created_at, updated_at | timestamp | |

At least one of `contact_id` and `deal_id` is set. Codes are stored in English; the frontend translates them. Foreign keys are turned on for every SQLite connection (`PRAGMA foreign_keys = ON`).

Money is stored in integer cents to avoid rounding errors; the API sends and receives dollars as numbers with two decimals.

## 4. Backend design

FastAPI app in `backend/`, run with uv. Layout:

```
backend/
  app/
    main.py          # FastAPI app, CORS for the dev frontend, startup creates and seeds the DB
    db.py            # engine, metadata, tables (SQLAlchemy Core)
    schemas.py       # Pydantic models for requests and responses
    rules.py         # stages, usual probabilities, late rules, funnel maths
    routers/         # organizations, contacts, deals, activities, pipeline, dashboard
    seed.py          # sample data, relative to today
  tests/             # pytest
```

The database file is `data/accountable.db` (git-ignored), or the path in `ACCOUNTABLE_DB` so the tests use their own.

### API

All under `/api`, JSON. Lists return everything (the MVP has hundreds of rows at most); search and sort happen in the browser.

| Method and path | Purpose |
|---|---|
| `GET/POST /organizations`, `GET/PUT/DELETE /organizations/{id}` | CRUD; `GET` one includes its contacts and deals |
| `GET /organizations/{id}/delete-impact` | counts of contacts, deals, activities that would go |
| `GET/POST /contacts`, `GET/PUT/DELETE /contacts/{id}` | CRUD; `GET` one includes organization, deals, timeline |
| `GET /contacts/{id}/delete-impact` | counts of activities deleted and deals unlinked |
| `GET/POST /deals`, `GET/PUT/DELETE /deals/{id}` | CRUD; `GET` one includes timeline; `PUT` applies R-DEAL-4 and R-DEAL-6 |
| `GET /deals/{id}/delete-impact` | count of activities |
| `POST /deals/{id}/move` | body `{stage, index}`: change stage and/or position in one transaction |
| `GET/POST /activities`, `PUT/DELETE /activities/{id}` | user activities; `stage_change` refuses edit and delete (409) |
| `PATCH /activities/{id}/follow-up` | body `{done}` |
| `GET /pipeline` | deals grouped by stage in position order, with per-column and board totals |
| `GET /dashboard` | key figures, 12 monthly points, funnel, follow-ups, recent activity |

Rules live in the backend only, so the board, tables and dashboard always agree: probability on stage change, stage-change entries, linking a deal activity to the main contact, delete rules, late deals, totals and the funnel. The frontend repeats the board totals maths only for the optimistic update.

**Moving a card:** `move` removes the deal from its old column, inserts it at `index` in the target column, and renumbers both columns 0..n. A new deal goes in at index 0.

**"Today":** the backend uses the computer's local date for late deals, follow-ups and the 12-month window.

Errors: 404 for a missing record, 422 for invalid input with French messages per field, 409 for refused actions.

## 5. Frontend design

React + TypeScript + Vite in `frontend/`.

### Libraries

| Need | Library |
|---|---|
| Routing | React Router |
| Server data, caching, optimistic updates | TanStack Query |
| Tables (sort, filter) | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Forms and validation | React Hook Form + Zod |
| Dialogs, menus, select, toasts | Radix UI primitives |
| Icons | Lucide |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |
| Date and number formatting | built-in `Intl` and `date-fns` with the `fr` locale |

Vite proxies `/api` to the backend in development.

### Routes

| Path | Screen |
|---|---|
| `/` | Tableau de bord |
| `/organisations`, `/organisations/:id` | table, organization page |
| `/contacts`, `/contacts/:id` | table, contact page |
| `/affaires`, `/affaires/:id` | table, deal page |
| `/pipeline` | board |

### Layout

A fixed sidebar on the left (240 px) on the page background: the Accountable wordmark, then the five sections with icons, the current one highlighted with a Sea Green pill. The main area has a page title, the main action on the right (« Nouvelle affaire »), then the content in white panels.

Forms open in a side sheet from the right (480 px), so the table or board stays visible. Delete confirmations are centred dialogs.

### Chosen mockup

The dashboard and the pipeline follow `docs/mockups/mockup-3-journee.html` (screenshots beside it: `mockup-3-journee-dashboard.png` and `mockup-3-journee-pipeline.png`). It sets the layout, sizes, spacing and colors; where it and this spec disagree, this spec wins. Its code is not reused: the app is built with the libraries above. The other two mockups are kept for reference only.

### Dashboard layout

One grid of three equal columns, 16 px gaps. Every panel spans whole columns, so all edges line up.

```
┌───────────────────────────────────────────────────────────────┐
│ Bonjour, voici votre journée     22/12/2026  [Nouvelle affaire]│
│ Tableau de bord                                               │
├────────────────────┬────────────────────┬─────────────────────┤
│ Pipeline ouvert    │ Revenu attendu     │ Gagné ce mois       │
├────────────────────┼────────────────────┴─────────────────────┤
│ Relances à faire   │ Revenu gagné, 12 derniers mois (ligne)   │
│ [relances en ret.] ├────────────────────┬─────────────────────┤
│ [affaires en ret.] │ Entonnoir          │ Affaires gagnées    │
│ En retard          │ des ventes         │ par mois (barres)   │
│ Aujourd'hui        ├────────────────────┴─────────────────────┤
│ Cette semaine      │ Pipeline par étape (barres empilées)     │
│ Plus tard (replié) │                                          │
├────────────────────┴──────────────────────────────────────────┤
│ Activité récente (deux colonnes de cinq)                      │
└───────────────────────────────────────────────────────────────┘
```

- **Key figure tiles:** solid Sea Green, Marigold and Coral with Midnight text, same width and height.
- **Follow-ups panel:** exactly as tall as the three chart rows beside it. A longer list scrolls inside the panel, so the panels stay aligned whatever the data. Every row has the same height: the description on the first line, the contact and deal links and the date on the second. Text that is too long is cut with « … » and shown in full on hover.
- **Funnel:** one left-aligned horizontal bar per stage, with the count and value above it and the Concern 3 note below.
- **Pipeline by stage:** two stacked bars on the same scale, open value then expected revenue, with a legend.
- **Month axis:** « déc. 26 »; when space is short, every second, third or fourth month is labelled, always including the current one.

### Pipeline layout

- Six columns of equal width (at least 178 px), 12 px apart, filling the height of the window. Each column scrolls on its own; room for its scrollbar is always reserved, so cards have the same width in every column.
- Column header: a solid block in the stage color with the stage name, the « + » button, total value, expected revenue and deal count. All six headers have the same height.
- Cards: `#F0F4F5` on the white column, all the same height (146 px). From top to bottom: name (two lines at most), organization (one line), value and probability, a thin probability bar in the stage color, close date and late badge.
- Board totals sit in the page header, to the left of « Nouvelle affaire ».

### State and updates

- TanStack Query holds server data, keyed by resource. After any change, the affected queries are refreshed (for example, a deal edit refreshes deals, pipeline, the organization, the contact and the dashboard).
- The board uses an optimistic update on drop (R-PIPE-4).
- Table search, sort and status filter are kept in the URL query string, so a refresh keeps them.

### Formatting

One module, `frontend/src/lib/format.ts`, holds every formatter (money, date, date-time, month, percentage) and every French label for stages, statuses and activity types. Nothing else formats values.

## 6. Visual design (brand)

The brand guidelines take priority over general design guidance. Light mode only.

### Type

- Instrument Sans for headings and body. Page titles 28 px semibold, except on the dashboard, where the greeting leads (Instrument Serif, 42 px) and the page title sits under it at 16 px semibold; panel titles 16 px semibold; body 14 px.
- Instrument Serif for a single accent: the dashboard greeting line (for example « Bonjour, voici votre journée ») and empty-state messages.
- JetBrains Mono for numbers, amounts, dates, percentages and IDs, with tabular figures so columns line up.

### Colors (CSS variables)

| Token | Value | Use |
|---|---|---|
| `--bg` | `#F0F4F5` | page background |
| `--panel` | `#FFFFFF` | panels, cards, sheets |
| `--ink` | `#073B4C` Midnight | text |
| `--ink-muted` | Midnight at 65 % | secondary text |
| `--sea-green` | `#06D6A0` | primary buttons (Midnight text), Gagné, active nav |
| `--sea-green-text` | `#048A67` | Sea Green as text on white |
| `--marigold` | `#FFC145` | second series, Qualifié status |
| `--marigold-text` | `#A36A00` | Marigold as text on white |
| `--coral` | `#F78C6B` | third series |
| `--cerulean` | `#118AB2` | information, fourth series (white text) |
| `--cerulean-text` | `#0D6F90` | Cerulean as text on white: links |
| `--raspberry` | `#EF476F` | late badge, delete button (white text) |
| `--raspberry-text` | `#C4244C` | Raspberry as text on white or on the light tint: late dates, overdue counts |
| `--raspberry-tint` | `#FDE8ED` | background of late cards and overdue counts |

Sea Green, Marigold, Cerulean and Raspberry are never used for small text on white; the darker `-text` tokens are (contrast checked to WCAG AA in the build).

**Stage colors** (board column headers, funnel, charts): Nouveau Cerulean, Qualifié Marigold, Proposition Coral, Négociation Sea Green dark, Gagné Sea Green, Perdu Midnight at 40 %. **Status badges:** Prospect Cerulean, Qualifié Marigold, Client Sea Green. Charts with three series use Sea Green, Marigold, Coral, then Cerulean and Raspberry.

### Surfaces

- Panels: white, 12 px corner radius, 20 px padding, 16 px apart, no outline, a soft shadow (`0 1px 2px rgba(7,59,76,.06), 0 4px 12px rgba(7,59,76,.04)`).
- No border on one edge of a panel, no single line across the top of the page, and gradients only where a chart area fill needs one (the line chart's fill, very light).
- Tables sit in a white panel; rows are separated by spacing and a hover tint, not lines.

### Tone

Plain business French, short labels, no jargon, no exclamation marks. Amounts always with their currency. Examples: « Nouvelle affaire », « Enregistrer », « Annuler », « Supprimer », « Aucune relance en retard ».

## 7. Sample data

Created by `backend/app/seed.py`, with dates relative to the day it runs (Concern 6). All text in French.

- **12 organizations** across about 8 industries (Industrie, Logiciel, Santé, Distribution, Conseil, BTP, Transport, Agroalimentaire), with websites and short notes.
- **40 contacts**, 0–5 per organization plus a few with no organization: about 15 Prospect, 12 Qualifié, 13 Client.
- **50 deals**: about 6 Nouveau, 6 Qualifié, 5 Proposition, 4 Négociation, 25 Gagné spread over the past 11 months and the current month (0 to 4 a month, at least 2 in the current month, so the monthly charts look alive), 4 Perdu. Values from 2 000 $US to 120 000 $US. A few open deals close in the coming months; 4 open deals are late. One or two have a hand-set probability.
- **About 220 activities**: notes, calls and emails over the past months, stage-change entries matching each deal's path through the stages, 6 follow-ups overdue, 2 due today, 6 due this week, a few later, and some done.

The seed is deterministic for a given date (fixed random seed), so tests can rely on it.

## 8. Testing

As in `docs/TECH_STACK.md`: `npm test` runs all three suites and fails if any fails; the tests use their own database.

- **Backend (pytest):** each rule in section 4 — probability on stage change and manual override, stage-change entries, deal activity linked to main contact, all three delete rules and their impact counts, move and renumbering, late deals, 12-month window, funnel, totals, validation errors.
- **Frontend (Vitest):** formatters (`1 234,56 $US`, `22/12/2026`, `75 %`, French months), label translations, board totals maths, accent-insensitive search.
- **End to end (Playwright, installed Google Chrome):** starts backend and frontend on test ports with a fresh seeded test database, then follows a salesperson's day: open the dashboard, search and sort each table, add/edit/delete each record and check the confirmation text, filter contacts, drag a card to another column and within a column then refresh, add a deal from a column, log an activity with a follow-up and see it on the dashboard, mark it done, mark a deal won and see the dashboard change, and check no console errors on every page.

Tests compare amounts after normalising the no-break spaces that `Intl` puts in French numbers.

## 9. Traceability

| Intent success criterion | Requirements |
|---|---|
| 1. Start with one command, land on dashboard with sample data | R-RUN-1, R-RUN-2, section 7 |
| 2. Tables, persistence, delete rules, reset | R-TBL-*, R-DEL-*, R-RUN-3, R-RUN-5 |
| 3. Status filter, linked records | R-TBL-7, R-PAGE-1..3 |
| 4. Pipeline drag, totals, add in column, late deals | R-PIPE-*, R-DEAL-4..5, R-DEAL-9 |
| 5. Timelines, stage-change entries, follow-ups | R-PAGE-4..5, R-DEAL-6, R-ACT-* |
| 6. Dashboard figures, 12 months | R-DASH-* |
| 7. French everywhere | R-L10N-* |
| 8. Sharp, on brand, stunning dashboard | section 6, R-DASH-2..5 |
| 9. Used end to end in a real browser | R-QA-1, R-QA-5, section 8 |

Open questions from the intent (sign-in, sharing data, audit trail, access beyond this computer) stay out of the MVP. The design keeps the way open: all rules are in the backend behind a JSON API, and the data access goes through SQLAlchemy Core, so moving to Supabase's Postgres later changes the connection, not the rules.
