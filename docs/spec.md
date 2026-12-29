# Spec: Accountable

This file describes the whole product as it stands today: what it does, how it is built and how it looks. It is the reference. When the product changes, this file changes with it, on the same branch.

The technology choices are in `docs/TECH_STACK.md`, and how to run and test the app is in `docs/STATUS.md`. Requirements have IDs, such as R-PIPE-4, so that plans, tests and code comments can point to them. Keep an ID when its requirement changes, and don't reuse the ID of one that was removed.

## 1. Product

### Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### What Accountable is

Accountable is a business management system. Today it is a complete sales CRM for one salesperson, running on their own computer. It is meant to grow into a full Business OS, including ERP. It should feel sharp, modern and professional, and be a pleasure to use.

It is in French, with a light mode and a dark mode. It is designed for laptop and desktop screens and adapts down to a phone-sized window.

It has five sections:

- **Tableau de bord**, the landing page: how sales are going, and the follow-ups to do
- **Organisations**: the companies we do business with
- **Contacts**: the people we deal with. A lead is a contact with the status Prospect, so there is no separate list of leads
- **Affaires**: the potential sales, with their stage, value and close date
- **Pipeline**: the deals as cards on a board, one column per stage

And four kinds of record: organizations, contacts, deals and activities. An activity is something that happened, or needs to happen, with a contact or a deal.

### Not in the product

Sign-in and several users, following the device's own dark mode setting, AI features, email, calendar and phone integrations, currencies other than US dollars, reports beyond the dashboard, tags and custom fields, changing the pipeline stages, import and export.

## 2. Requirements

### 2.1 Running the app

- **R-RUN-1** `npm run dev` starts the backend and the frontend together on Mac, Linux and Windows, and prints the address to open. Opening it lands on the dashboard. The ports are fixed (8000 and 5173): the app stops with an error if one is taken.
- **R-RUN-2** The first start with no database creates one and fills it with the sample data. A database whose records have all been deleted stays empty.
- **R-RUN-3** `npm run seed` deletes all data and puts the sample data back, without asking. It works whether or not the app is running; the page shows the new data on its next load.
- **R-RUN-4** Nothing is loaded from the internet at run time: fonts, scripts and images are all bundled.
- **R-RUN-5** Every change is saved to the database as soon as it is made and is still there after a refresh and after a restart.
- **R-RUN-6** `npm test` runs all unit and end-to-end tests against separate test databases and never touches the user's data.

### 2.2 Tables

Organizations, contacts and deals each have a table with:

- **R-TBL-1** A search box that filters rows as you type, ignoring case and accents (« negociation » finds « Négociation »). A row matches when every word typed is found somewhere in its searched text:
  - Organizations: name, industry, website
  - Contacts: name, organization, job title, e-mail, phone, status
  - Deals: name, organization, main contact, stage, and « En retard » for a late deal
- **R-TBL-2** Sorting by clicking a column heading: ascending, then descending, then back to the default order. An arrow shows the current sort. Text sorts in French order (« Épicerie » with the E), numbers inside text sort by value, stages sort in stage order, and empty values go last.
- **R-TBL-3** A « Nouveau … » button that opens a form to add a record.
- **R-TBL-4** Edit and delete actions on each row. Clicking the row elsewhere opens the record's page.
- **R-TBL-5** Delete asks for confirmation in a dialog that names the record and says what happens to linked records, with counts, for example: « Supprimer l'organisation Dupont SA ? » then « Ses 3 contacts, 2 affaires et 14 activités seront aussi supprimés. »
- **R-TBL-6** An empty state when the search finds nothing (« Aucun résultat pour « … » »), and another when there are no records yet.

| Table | Columns | Default order |
|---|---|---|
| Organisations | Nom, Secteur, Site web, Contacts (count), Affaires ouvertes (count), Valeur ouverte | Nom A→Z |
| Contacts | Nom, Organisation, Poste, E-mail, Téléphone, Statut | Nom A→Z, by full name, first name first |
| Affaires | Nom, Organisation, Contact principal, Étape, Valeur, Probabilité, Date de clôture | Date de clôture, soonest first |

- **R-TBL-7** The contacts table has a status filter above it: Tous, Prospect, Qualifié, Client, with a count on each. It combines with the search, and the counts follow the search.
- **R-TBL-8** In the deals table, a late deal (R-DEAL-9) shows its close date in `--raspberry-text` with a « En retard » badge.

### 2.3 Delete rules

- **R-DEL-1** Deleting an organization deletes its contacts, its deals, and every activity linked to any of them. That includes activities its contacts have on another organization's deal. That other deal stays, with no main contact, and the confirmation says so.
- **R-DEL-2** Deleting a contact deletes the activities linked only to them. Activities also linked to a deal stay on the deal, with no contact, so the deal keeps its history. Their deals stay, with no main contact. The confirmation says all of this.
- **R-DEL-3** Deleting a deal deletes its activities, including its stage-change entries.
- **R-DEL-4** The backend applies these rules in one transaction, and the counts shown in the confirmation use the same conditions as the delete. The frontend never deletes linked records itself.

### 2.4 Records and their pages

- **R-PAGE-1 Organization page:** its details, its contacts (a small table), its deals (a small table, late ones marked), and buttons to edit, delete, add a contact here and add a deal here. The website is a link when it is a valid web address.
- **R-PAGE-2 Contact page:** details, status badge, a link to their organization, their deals, and their timeline. A « Journaliser une activité » button.
- **R-PAGE-3 Deal page:** details (organization, main contact, stage, value, probability, expected revenue, close date, late badge), a stage selector, and its timeline. A « Journaliser une activité » button.
- **R-PAGE-4 Timeline:** every activity for the record, newest first by activity date. Each entry shows its type icon, description, date, the other linked record (deal or contact) as a link, and its follow-up with a done checkbox if it has one. User activities have edit and delete; stage-change entries don't.
- **R-PAGE-5** A contact's timeline includes activities logged on their deals while they were the main contact, since those are linked to them.
- **R-PAGE-6** Two organizations can't have the same name, ignoring case, accented letters included (« Épicerie » and « épicerie » are the same name).
- **R-PAGE-7** A contact's organization is optional, so a lead can be entered before their company is known. A contact has a status: Prospect (the default), Qualifié or Client.

### 2.5 Deals and stages

- **R-DEAL-1** Stages, in order: Nouveau, Qualifié, Proposition, Négociation, Gagné, Perdu. Open stages are the first four.
- **R-DEAL-2** Usual probabilities: Nouveau 10 %, Qualifié 25 %, Proposition 50 %, Négociation 75 %, Gagné 100 %, Perdu 0 %.
- **R-DEAL-3** A new deal takes its stage's usual probability unless one is entered in the form.
- **R-DEAL-4** When a deal changes stage, by any route (drag on the board, stage selector, edit form), its probability becomes the new stage's usual probability. If the same edit sets a new stage and then a probability, the probability entered wins.
- **R-DEAL-5** A probability changed by hand is kept until the next stage change. Moving a card within its own column is not a stage change.
- **R-DEAL-6** A stage change adds a read-only entry « Passé de Proposition à Négociation » to the timeline of the deal and of its main contact at that moment, if any. It is dated now, shows in the dashboard's recent activity, and can't be edited, deleted or given a follow-up, so the history stays truthful.
- **R-DEAL-7** Moving to Gagné or Perdu doesn't change the close date. The user corrects it by hand if needed.
- **R-DEAL-8** Expected revenue of a deal = value × probability. Value is in US dollars, from 0 to 999 999 999,99, with cents. Probability is a whole number from 0 to 100.
- **R-DEAL-9** A deal is late when it is in an open stage and its close date is before today (local date).
- **R-DEAL-10** A deal needs an organization. Its main contact is optional and must work at that organization when either one is chosen or changed. If the contact later moves to another organization, the deal keeps them.
- **R-DEAL-11** Changing a deal's main contact doesn't relink its past activities.
- **R-DEAL-12** A deal whose stage is changed by the selector or the edit form goes to the top of its new column.

### 2.6 Pipeline

- **R-PIPE-1** One column per stage, in stage order, each card showing name, organization, value, probability, close date and a late badge. Clicking a card opens the deal.
- **R-PIPE-2** Dragging a card to another column changes its stage (with R-DEAL-4 and R-DEAL-6). Dragging within a column changes its place. A card can be dropped at any position, and stays exactly there, also after a refresh. Dropped outside the board, it goes back.
- **R-PIPE-3** Each column header shows its deal count, total value and expected revenue. The board header shows total value and expected revenue of open deals only.
- **R-PIPE-4** All totals update as soon as the card is dropped, before the server replies (optimistic update). If the server refuses, the card goes back and a message says the move failed.
- **R-PIPE-5** Each column has a « + » button that opens the new-deal form with that stage chosen. A new deal goes to the top of its column, wherever it was added from.
- **R-PIPE-6** Late cards stand out: a Raspberry-tinted card background (`--raspberry-tint`), the close date in `--raspberry-text` and a « En retard » badge.
- **R-PIPE-7** Dragging works with the mouse, with a long press on a touch screen, and with the keyboard: Space lifts and drops, the arrows move, Escape cancels, Enter opens the deal. Instructions and announcements for screen readers are in French.

### 2.7 Activities and follow-ups

- **R-ACT-1** From a contact or deal page, « Journaliser une activité » opens a form: type (Note, Appel, E-mail), description (required), date and time (default now), optional follow-up date.
- **R-ACT-2** An activity logged on a deal is linked to the deal and to its main contact at that moment, if there is one. Logged on a contact, it is linked to the contact, and the form can also link one of the deals they are the main contact of.
- **R-ACT-3** Activities can be edited and deleted, with confirmation before deleting. Every field in R-ACT-1 can be edited; the linked contact and deal can't.
- **R-ACT-4** A follow-up is open until marked done. It can be marked done from the timeline or the dashboard, and unmarked from the timeline. Changing its date makes it open again.
- **R-ACT-5** An open follow-up is « En retard » if its date is before today, « Aujourd'hui » if today, otherwise « À venir ». A done one is « Faite ».

### 2.8 Dashboard

- **R-DASH-1 Key figures:** open pipeline value, expected revenue of open deals and revenue won this month in three tiles on the top row; number of overdue follow-ups and number of late deals at the top of the follow-ups panel. The late deals figure links to the deals table, searched for « en retard ».
- **R-DASH-2 Revenue won (line chart):** revenue won per month for the last 12 months up to and including the current month, by each won deal's close date. Months with nothing show 0. There is no period selector.
- **R-DASH-3 Deals won (bar chart):** number of deals won per month, same 12 months.
- **R-DASH-4 Sales funnel:** horizontal bars for the stages Nouveau to Gagné. Each shows the count and value of the deals currently at that stage or further along, Won included. Lost deals are left out, because a lost deal's furthest stage isn't recorded reliably. A note under the funnel says this.
- **R-DASH-5 Pipeline by stage:** a stacked bar of open value by stage, and one of expected revenue on the same scale.
- **R-DASH-6 Follow-ups:** open follow-ups, overdue first then soonest, each with its contact and deal links and a done checkbox. Grouped as « En retard », « Aujourd'hui », « Cette semaine » (tomorrow to seven days from today, both included) and « Plus tard » (collapsed).
- **R-DASH-7 Recent activity:** the 10 newest activities, stage changes included, by activity date.
- **R-DASH-8** All figures come from the backend's dashboard endpoint and reflect the latest data each time the dashboard opens, including a deal just marked won or a new follow-up.

### 2.9 Language and formats

- **R-L10N-1** Every label, message, button, empty state, error, tooltip and the sample data text are in French.
- **R-L10N-2** Dates: `JJ/MM/AAAA` (`22/12/2026`); with a time, `22/12/2026 14:30`. Months on chart axes: « janv. 26 ».
- **R-L10N-3** Amounts: French number format in US dollars, `1 234,56 $US`. Key figures, pipeline cards and column totals drop the cents (`1 235 $US`), and chart labels may abbreviate (`12,5 k$US`), but the currency always shows.
- **R-L10N-4** Percentages: `75 %`.
- **R-L10N-5** Date fields accept and show `JJ/MM/AAAA`; amount fields accept « 1 234,56 », « 1234.56 » and « 1 234,56 $US ». The API uses ISO 8601 dates and plain numbers.
- **R-L10N-6** French typography: a no-break space before `:`, `?`, `%` and `$US`; « guillemets » for quotes.

| Code | Label |
|---|---|
| Stages `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` | Nouveau, Qualifié, Proposition, Négociation, Gagné, Perdu |
| Statuses `lead`, `qualified`, `customer` | Prospect, Qualifié, Client |
| Activity types `note`, `call`, `email`, `stage_change` | Note, Appel, E-mail, Changement d'étape |

### 2.10 Quality

- **R-QA-1** No errors or warnings in the browser console on any screen or action.
- **R-QA-2** Forms validate before saving and say what is wrong next to the field (« Le nom est obligatoire »). Server errors show as a short message, never a stack trace.
- **R-QA-3** Every action shows feedback, with a short message after a save or a delete (« Affaire enregistrée »).
- **R-QA-4** The app works from 360 px wide (phone) up, as described in « Smaller screens » in section 5.
- **R-QA-5** Before a change is called done, someone uses what it touches in a real browser and checks each screen by eye.

### 2.11 Light and dark mode

- **R-MODE-1** Every page has a button that switches the whole app between light and dark mode at once, without a reload. It is there too while a page loads, when loading fails and on « Page introuvable ».
- **R-MODE-2** The app opens in light mode until the user chooses otherwise. It ignores the device's own setting.
- **R-MODE-3** The choice is kept in the browser (`localStorage`), so it survives a refresh and a restart, and `npm run seed` leaves it alone. If it can't be read, the app opens in light mode; if it can't be saved, the button still works until the page is reloaded.
- **R-MODE-4** The saved mode is applied before the first paint: a page opened in dark mode never flashes white.
- **R-MODE-5** The mode covers everything on the screen: pages, tables, forms, menus, dialogs, messages, charts and their tooltips, and the browser's own scrollbars and controls.
- **R-MODE-6** The button names the mode it switches to: « Mode sombre » with a moon in light mode, « Mode clair » with a sun in dark mode. Where only the icon shows, that name is its tooltip and its label for screen readers. It works with the keyboard.

## 3. Data model

SQLite, through SQLAlchemy Core. IDs are integers. Timestamps are stored in UTC ISO 8601; dates without time (close date, follow-up date) as `YYYY-MM-DD`. Short text fields hold up to 200 characters, notes and descriptions up to 5 000.

### organizations
| Column | Type | Notes |
|---|---|---|
| id | int PK | |
| name | text, required | unique, ignoring case (R-PAGE-6) |
| website | text | optional |
| industry | text | optional, free text |
| notes | text | optional |
| created_at, updated_at | timestamp | |

### contacts
| Column | Type | Notes |
|---|---|---|
| id | int PK | |
| first_name | text | optional |
| last_name | text, required | |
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
| contact_id | int FK → contacts, ON DELETE SET NULL | optional, the main contact |
| stage | text | `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` |
| value_cents | int | US cents, ≥ 0 |
| probability | int | 0–100 |
| close_date | date | required, expected or actual |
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
| occurred_at | timestamp | the activity date |
| follow_up_date | date | optional |
| follow_up_done | bool | default false |
| created_at, updated_at | timestamp | |

At least one of `contact_id` and `deal_id` is set. Codes are stored in English; the frontend translates them. Foreign keys are turned on for every SQLite connection.

Money is stored in integer cents to avoid rounding errors; the API sends and receives dollars as numbers with up to two decimals. Expected revenue is summed in whole cents times percent and rounded once, at the end.

There is no migration tool: a change to the tables means reseeding, which loses what was entered.

## 4. Backend design

FastAPI app in `backend/`, run with uv, listening on this computer only (127.0.0.1).

```
backend/
  app/
    main.py          # FastAPI app, CORS for the dev frontend, error handlers, first-start seeding
    db.py            # engine, tables (SQLAlchemy Core), read and write connections
    schemas.py       # Pydantic models for requests and responses, French validation messages
    rules.py         # stages, usual probabilities, lateness, totals, funnel, 12-month window
    services.py      # every read and write the routers share
    routers/         # organizations, contacts, deals, activities, pipeline, dashboard
    seed.py          # sample data, relative to today
  tests/             # pytest
```

The database file is `data/accountable.db` (git-ignored), or the path in `ACCOUNTABLE_DB`, which the tests use.

### API

All under `/api`, JSON. Lists return everything (hundreds of rows at most); search and sort happen in the browser.

| Method and path | Purpose |
|---|---|
| `GET /health` | says the backend is ready |
| `GET/POST /organizations`, `GET/PUT/DELETE /organizations/{id}` | CRUD; `GET` one includes its contacts and deals |
| `GET /organizations/{id}/delete-impact` | what the delete would do |
| `GET/POST /contacts`, `GET/PUT/DELETE /contacts/{id}` | CRUD; `GET` one includes its deals and timeline |
| `GET /contacts/{id}/delete-impact` | what the delete would do |
| `GET/POST /deals`, `GET/PUT/DELETE /deals/{id}` | CRUD; `GET` one includes its timeline; `PUT` applies R-DEAL-4 and R-DEAL-6 |
| `GET /deals/{id}/delete-impact` | what the delete would do |
| `POST /deals/{id}/move` | body `{stage, index}`: change stage, position or both; returns the pipeline |
| `GET/POST /activities`, `PUT/DELETE /activities/{id}` | user activities; `stage_change` refuses edit and delete (409) |
| `PATCH /activities/{id}/follow-up` | body `{done}`; 409 if the activity has no follow-up |
| `GET /pipeline` | deals grouped by stage in position order, with per-column and open totals |
| `GET /dashboard` | every dashboard figure and list |

Conventions:

- Names are in `snake_case`, amounts in dollars, dates as `YYYY-MM-DD`, timestamps in UTC ending in `Z`.
- Create and update return the saved record; delete returns 204.
- A deal carries `organization` and `contact` as `{id, name}`, `expected_revenue` and `is_late`. An activity carries `follow_up_status`: `overdue`, `today`, `upcoming`, `done`, or null with no follow-up. An organization carries `contact_count`, `open_deal_count` and `open_value`.
- `delete-impact` returns `contacts`, `deals`, `activities` and `unlinked_deals`, with 0 where a count doesn't apply.
- A deal saved with no `probability` takes the usual one if it is new or its stage changed, and otherwise keeps its own.
- Errors are `{message, fields}`, in French, where `fields` maps a field name to its message. 404 for a missing record, 422 for invalid input, 409 for a refused action. An unexpected error returns 500 with a general message, and the detail stays in the server's log.

### Rules

- **Rules live in the backend only,** so the board, tables and dashboard always agree. The browser never works out lateness, follow-up status or totals. The one exception is the board: `frontend/src/lib/board.ts` repeats the usual probabilities and the totals for the optimistic update, and the server's reply has the last word.
- **Each write is one transaction:** all of it is saved, or none of it.
- **Moving a card:** `index` is counted after the card is taken out of its old place. Every stage column stays numbered 0..n after a move, a stage change, a new deal or a delete.
- **"Today"** is the computer's local date, for late deals, follow-ups and the 12-month window. The functions in `rules.py` receive it as an argument.

## 5. Frontend design

React + TypeScript + Vite in `frontend/`. Vite proxies `/api` to the backend.

### Libraries

| Need | Library |
|---|---|
| Routing | React Router |
| Server data, caching, optimistic updates | TanStack Query |
| Tables (sort) | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Forms and validation | React Hook Form + Zod |
| Dialogs, selects, status filter, toasts | Radix UI primitives |
| Icons | Lucide |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |
| Date and number formatting | built-in `Intl` |

### Code layout

- `src/lib/`: `api.ts` (typed client), `format.ts`, `parse.ts` (dates and amounts typed in forms), `search.ts`, `board.ts` (optimistic move), `theme.ts` (light or dark mode and the saved choice)
- `src/components/`: what several sections share, such as the data table, side sheet, delete dialog and timeline
- `src/features/`: one folder per section, plus `activities`
- `src/styles/`: `tokens.css` (section 6) and `base.css`. `tokens.css` is the only file that holds color values, for both modes; every other file, charts included, uses its tokens

`format.ts` holds every formatter and every French label for stages, statuses and activity types. Nothing else formats values.

### Routes

| Path | Screen |
|---|---|
| `/` | Tableau de bord |
| `/organisations`, `/organisations/:id` | table, organization page |
| `/contacts`, `/contacts/:id` | table, contact page |
| `/affaires`, `/affaires/:id` | table, deal page |
| `/pipeline` | board |
| anything else | « Page introuvable », with a link to the dashboard |

### Layout

A fixed sidebar on the left (240 px) on the page background: the Accountable wordmark, then the five sections with icons, the current one highlighted with a Sea Green pill. The light and dark mode button (R-MODE-1) is at the bottom of the sidebar, with an icon and a label. The main area has a page title, the main action on the right (« Nouvelle affaire »), then the content in panels.

Forms open in a side sheet from the right (480 px), so the table or board stays visible. A click outside the sheet doesn't close it, so nothing typed is lost by accident. Delete confirmations are centred dialogs.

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
- **Funnel:** one left-aligned horizontal bar per stage, with the count and value above it and the note of R-DASH-4 below.
- **Pipeline by stage:** two stacked bars on the same scale, open value then expected revenue, with a legend.
- **Month axis:** « déc. 26 »; when space is short, every second, third or fourth month is labelled, always including the current one.
- **Screen readers:** every chart also has a text version.

### Pipeline layout

- Six columns of equal width (at least 178 px), 12 px apart, filling the height of the window. They all fit on a 1 440 px screen; on a narrower one the board scrolls sideways under the fixed page header. Each column scrolls on its own; room for its scrollbar is always reserved, so cards have the same width in every column.
- Column header: a solid block in the stage color with the stage name, the « + » button, total value, expected revenue and deal count. All six headers have the same height.
- Cards: the page background color (`--bg`) on the panel-colored column, all the same height (146 px). From top to bottom: name (two lines at most), organization (one line), value and probability, a thin probability bar in the stage color, close date and late badge.
- Board totals sit in the page header, to the left of « Nouvelle affaire ».

### Smaller screens

| Width | What changes |
|---|---|
| 1 279 px and below | The sidebar becomes a strip of icons (88 px), and the mode button shows its icon alone |
| 1 139 px and below | Tables become cards, with buttons to sort; the dashboard's follow-ups take the full width and their natural height |
| 1 023 px and below | Record pages have one column |
| 767 px and below | The menu is a tab bar at the bottom, the mode button is an icon at the right of the « Accountable » line at the top, the dashboard has one column, and the board shows one stage column and the edge of the next |

On a touch screen, buttons are larger.

### State and updates

- TanStack Query holds server data, keyed by resource. After any change, every query is refreshed: the data is small, and nothing can be forgotten. The one exception is the pipeline, which isn't reloaded during a drag or while moves are being sent.
- On the board, moves are sent one at a time, in order. If one is refused, it is undone and the later ones are kept.
- Table search, sort and status filter are kept in the URL (`q`, `tri`, `statut`), so a refresh keeps them.
- The mode is a `data-theme` attribute on the `<html>` element, set from `localStorage` before the app starts. The tokens change with it, so components don't need to know the mode.

## 6. Visual design (brand)

The brand guidelines, in `.claude/skills/brand/`, take priority over general design guidance. The dashboard and pipeline layouts come from the mockup `docs/mockups/mockup-3-journee.html`; it and the two mockups not chosen show light mode and are kept for reference only. Fonts, sizes, spacing and layout are the same in both modes: only colors and shadows change.

### Type

- Instrument Sans for headings and body. Page titles 28 px semibold, except on the dashboard, where the greeting leads (Instrument Serif, 42 px) and the page title sits under it at 16 px semibold; panel titles 16 px semibold; body 14 px.
- Instrument Serif for a single accent: the dashboard greeting line (« Bonjour, voici votre journée ») and empty-state messages.
- JetBrains Mono for numbers, amounts, dates and percentages, with tabular figures so columns line up.

### Colors (CSS variables)

**Colors that change with the mode**

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#F0F4F5` | `#04232E` | page background, pipeline cards, form fields |
| `--panel` | `#FFFFFF` | `#000000` | panels, cards, sheets, dialogs |
| `--raised` | `#FFFFFF` | `#062F3D` | menus that open over a panel, the tab bar on phones |
| `--card-raised` | `#F0F4F5` | `#073B4C` Midnight | a pipeline card on hover or being dragged |
| `--ink` | `#073B4C` Midnight | `#CDD8DB` Sea Mist | text |
| `--ink-muted` | Midnight at 72 % | Sea Mist at 72 % | secondary text |
| `--ink-faint` | Midnight at 13 % | Sea Mist at 18 % | track of the probability bar, table cards on hover on narrow screens |
| `--tint` | Midnight at 6 % | Sea Mist at 10 % | hover, neutral badges |
| `--sea-green-text` | `#048563` | `#3FE0B5` | Sea Green as text, the revenue line |
| `--marigold-text` | `#A36A00` | `#FFD07A` | Marigold as text |
| `--cerulean-text` | `#0D6F90` | `#5FBEDD` | Cerulean as text: links |
| `--raspberry-text` | `#C4244C` | `#FF8FA8` | Raspberry as text: late dates, overdue counts, form errors |
| `--raspberry-tint` | `#FDE8ED` | `#3A1320` | background of late cards, overdue counts and form errors |
| `--raspberry-tint-hover` | `#FBDDE4` | `#4A1829` | the same on hover |

The other faint shades (quiet buttons, field outlines, checkboxes, scrollbars, chart grid lines, overlays and shadows) are tokens too: Midnight at a low opacity in light mode and Sea Mist at a low opacity in dark mode, except that overlays and shadows are described in Surfaces below, and that the « + » button on column headers keeps the same hover in both modes, like the header itself.

**Colors that stay the same in both modes**

| Token | Value | Use |
|---|---|---|
| `--sea-green` | `#06D6A0` | primary buttons, Gagné, active nav |
| `--sea-green-hover` | `#05C593` | primary buttons on hover |
| `--marigold` | `#FFC145` | second series, Qualifié |
| `--coral` | `#F78C6B` | third series, Proposition |
| `--cerulean` | `#118AB2` | information, fourth series, Nouveau, Prospect, focus ring |
| `--negotiation` | `#048563` | Négociation |
| `--raspberry` | `#EF476F` | late badge, delete button |
| `--raspberry-hover` | `#DC3A61` | delete button on hover |
| `--lost` | `#9CB1B7` | Perdu |
| `--message` | `#073B4C` Midnight | messages and chart tooltips |
| `--message-error` | `#C4244C` | error messages |
| `--on-bright` | `#073B4C` Midnight | text and icons on Sea Green, Marigold, Coral and `--lost` |
| `--on-deep` | `#FFFFFF` | text and icons on Cerulean, `--negotiation`, Raspberry and messages |

Large blocks of color, such as the key figure tiles and the pipeline column headers, therefore look the same in both modes, text included.

Sea Green, Marigold, Cerulean and Raspberry are never used for small text on the page, a panel or a tint; the `-text` tokens are, darker in light mode and lighter in dark mode. Small text on those surfaces meets WCAG AA contrast (4.5:1) in both modes: `--ink-muted` and `--sea-green-text` are as dark as they are in light mode for that reason. In light mode, `--sea-green-text` and `--marigold-text` reach it on white only, so small text in those two stays on plain panels.

**Stage colors** (board column headers, stage badges, funnel, charts): Nouveau Cerulean, Qualifié Marigold, Proposition Coral, Négociation dark Sea Green (`--negotiation`), Gagné Sea Green, Perdu `--lost`. **Status badges:** Prospect Cerulean, Qualifié Marigold, Client Sea Green.

### Surfaces

- Panels: white in light mode and black in dark mode, 12 px corner radius, 20 px padding, 16 px apart, no outline, a soft shadow (`0 1px 2px rgba(7,59,76,.06), 0 4px 12px rgba(7,59,76,.04)`) in light mode.
- In dark mode a shadow hardly shows, so surfaces are told apart by color: black panels on the `#04232E` page, `--raised` for menus over a panel and for the phone's tab bar, and `--card-raised` for a pipeline card on hover or being dragged. A late card keeps its `--raspberry-tint`. The overlay behind a sheet or a dialog is Midnight at 60 % (in light mode, 18 % behind a sheet and 42 % behind a dialog), so the black sheet or dialog stands out from it, even over black panels.
- No border on one edge of a panel, no single line across the top of the page, and gradients only where a chart area fill needs one (the line chart's fill, very light).
- Tables sit in a panel; rows are separated by spacing and a hover tint, not lines.

### Tone

Plain business French, short labels, no jargon, no exclamation marks. Amounts always with their currency. Examples: « Nouvelle affaire », « Enregistrer », « Annuler », « Supprimer », « Aucune relance en retard ».

## 7. Sample data

Created by `backend/app/seed.py`, with dates relative to the day it runs, so it always looks fresh when created. It then ages normally. All text is in French.

- **12 organizations** across 8 industries (Industrie, Logiciel, Santé, Distribution, Conseil, BTP, Transport, Agroalimentaire), with websites and short notes.
- **40 contacts**, 0 to 5 per organization and 4 with no organization: 15 Prospect, 12 Qualifié, 13 Client.
- **50 deals**: 6 Nouveau, 6 Qualifié, 5 Proposition, 4 Négociation, 25 Gagné over the last 12 months (0 to 4 a month, 2 in the current month, never after today), 4 Perdu. Values from 5 400 $US to 120 000 $US. 4 open deals are late, and 2 have a hand-set probability.
- **220 activities**: notes, calls and emails over the past months, stage-change entries matching each deal's path through the stages, and follow-ups: 6 overdue, 2 due today, 6 due in the next seven days, 3 later and 8 done.

The seed is deterministic for a given date, so tests can rely on it.

## 8. Testing

`npm test` runs the three suites, one after the other, and fails if any fails. The tests use their own databases and refuse to run on `data/accountable.db`.

- **Backend (pytest, `backend/tests/`):** every rule and endpoint above, including the delete rules and their counts, moves and renumbering, dates at the edges of months and years, validation and other errors, and the sample data. A new database per test and a fixed date.
- **Frontend (Vitest, beside the code in `frontend/src/`):** formatters and labels, parsing, search, the optimistic move and its totals, the data table, the deal form's probability and contact rules, and the mode button and its saved choice.
- **End to end (Playwright with the installed Google Chrome, `e2e/`):** starts the backend and the frontend on test ports, then follows a salesperson through every section: tables, forms, deletes and their confirmation text, the pipeline by mouse, touch and keyboard, timelines, follow-ups, dashboard figures, layout at desktop and smaller widths, the mode button and its choice kept after a reload, and data kept after a restart. Every test that opens a page also fails on an unexpected error or warning in the browser console.

Tests compare amounts after normalising the no-break spaces that `Intl` puts in French numbers.

## 9. Where this is heading

These are directions, not features to build now: sign-in, several people sharing the same data with a record of who did what, and access beyond this computer. The design keeps the way open: the rules are in the backend behind a JSON API, and data access goes through SQLAlchemy Core. `docs/TECH_STACK.md` names the services planned for this.
