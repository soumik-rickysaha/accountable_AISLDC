# Intent: the Accountable MVP

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month over the **last 12 months**, the open pipeline and its expected revenue (each open deal's value times its probability of close), a sales funnel showing the **current value sitting in each stage from New through Won (excluding Lost)**, recent activity (including automatic stage-change entries), and undone follow-ups grouped as **overdue** (before today) and **upcoming** (today through the next 14 days). Follow-ups can be marked done straight from the dashboard, and clicking one opens its contact or deal. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. Which figures each one shows, and how, is the designer's call.
- **Organizations**: the companies we do business with. Open one to see its contacts and deals.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them.
- **Deals**: the potential sales, with each one's stage, value and close date, with a filter by stage. Open one to see its details and its timeline. A deal still open (New, Qualified, Proposal or Negotiation) with an expected close date strictly before today stands out as late, in the table and on its pipeline card.
- **Pipeline**: the deals as cards on a board, one column per stage (**all 6 columns: New, Qualified, Proposal, Negotiation, Won and Lost**). Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The board header shows the total value and expected revenue of the **open deals only**. Open stage columns show their own deal count, total value and expected revenue; the Won and Lost columns show their deal count and total value (no expected revenue). All figures update as soon as a card moves.

Every table has a search box, columns you can sort by clicking their headings, a way to add a new record, and edit and delete on each row. Clicking a row's name opens its detail page. That's how we add a new deal, a new lead or a new customer. Deleting asks first and explains what will happen to linked records:

- Deleting an **organization** also deletes its contacts, deals and their activities.
- Deleting a **contact** unlinks it from any deals (leaving those deals and deal activities intact) and deletes activities logged directly on that contact.
- Deleting a **deal** also deletes the activities logged on that deal.

From any contact or deal you can log an activity (a note, call or email) and give it a follow-up date. An activity logged on a deal also appears on the timeline of that deal's main contact, if one is linked. A follow-up shows on the dashboard as a task until it's marked done. Manually logged activities can be edited and deleted too. When a deal moves to another stage (including Won or Lost) — whether dragged on the pipeline board or changed via the edit deal form — an entry such as "Moved from Proposal to Negotiation" appears in its timeline and in the dashboard's recent activity by itself. Stage-change entries are **read-only** (not editable or deletable).

### Four kinds of record

- **Organization**: a company we do business with. Name (required), website, industry and notes. Duplicate organization names are allowed. An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name (required), email, phone, job title, the organization they belong to (**optional**), and a status (lead, qualified or customer). Duplicate emails are allowed. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale. Name (required), the organization it is with (**required**), the main contact it is with (**optional**; if set, must belong to that organization), its stage (New, Qualified, Proposal, Negotiation, Won or Lost), its value in **whole US dollars** (e.g. `$12,500`), its probability of close, and its expected or actual close date. Each stage has a default probability of close: **New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%**. A deal takes its new stage's probability when it moves; a probability set by hand is kept until the stage changes. Moving a deal to **Won** or **Lost** automatically sets its close date to today.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call or email), the contact or deal it relates to, a description and when it happened, and optionally a follow-up date and whether it's done. Activities logged on a deal also surface on that deal's main contact's timeline if linked.

### Sample data

Accountable comes with realistic sample data (~10 organizations, ~25 contacts, ~25 deals and ~50 activities), so every screen looks alive the first time it starts: organizations across several industries, contacts at every status, deals at every stage (including deals won and lost over the past 12 months, deals expected to close in the months ahead and a few running late), and activities with some follow-ups due soon and some overdue. Dates are generated **relative to the date the database is seeded**, so overdue follow-ups, upcoming follow-ups, late deals and the 12-month charts always look current whenever `npm run seed` is run.

### Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance. The MVP is light mode, designed for a laptop or desktop screen.

## Affected users and systems

- One salesperson, using Accountable on their own computer every day. The rest of the sales team joins later.
- No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch.
- Not in the MVP: sign-in, user accounts or several users; a dark mode or a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Success criteria

1. Someone non-technical can start Accountable with the one documented command, open it in a browser and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. Deleting asks first and explains what happens to linked records (organizations cascade to contacts, deals and their activities; contacts unlink from deals and delete their direct activities; deals delete their activities). The reset command brings back the sample data with dates relative to the seed date.
3. Contacts can be filtered by status, deals can be filtered by stage, clicking a row's name opens its detail page, and each record's page shows the records it's linked to. Duplicate organization names and contact emails are allowed.
4. Pipeline shows all 6 columns (New, Qualified, Proposal, Negotiation, Won and Lost). Dragging a deal to another column changes its stage and updates its probability to the stage default (New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%), sets the close date to today when moving to Won or Lost, and the deals list reflects those changes. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board header shows open-only totals, open columns show count, value and expected revenue, and Won/Lost columns show count and total value — all updating immediately. A deal added in a column starts at that stage, and open deals with a close date strictly before today stand out.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first; activities logged on a deal also appear on its linked main contact's timeline. Moving a deal's stage via drag-and-drop or the edit deal form adds a read-only entry to its timeline and the dashboard's recent activity. Follow-ups show on the dashboard grouped as overdue (before today) or upcoming (today through the next 14 days), can be clicked through to their contact or deal, and can be marked done straight from the dashboard.
6. The dashboard's figures match the data (12-month won deals/revenue, open pipeline and expected revenue, funnel of current value in New through Won excluding Lost), and they reflect a deal marked won or a new follow-up. All currency values display in whole US dollars (e.g. `$12,500`).
7. Every screen is sharp, modern and professional, and follows the brand. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
8. Before it's called done, someone has used it end to end in a real browser, the way a salesperson would: every section and every action above, each screen checked by eye, with no errors in the browser's console. Passing tests is necessary, but it isn't enough.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what are for a later intent.
- Making Accountable available to people beyond the computer it runs on is for later too.
