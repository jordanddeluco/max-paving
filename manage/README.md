# Max Paving — Manage panel

The back office for Max Paving (planned for `manage.maxpavingkc.com`). The menu follows the business:

| Department | What's in it |
|---|---|
| **Owner view, Today, Live map** | The whole company at a glance, what needs doing today, and where people and jobs are |
| **Sales & marketing** | Overview, leads, estimates, customers, prospects map, campaigns, repeat work |
| **Production** | Overview, jobs, schedule, daily reports, equipment, warranties |
| **Employees** | Overview, time clock, timesheets, people, time off, safety |
| **Accounting** | Overview (profit and loss), invoices, bills, job profit, cash flow, payroll |
| **Admin** | Company documents, settings |

**QuickBooks Online** stays the official books. The panel connects to it, and its profit figures are for running the company, not for taxes.

It is plain HTML, CSS and JavaScript modules with no build step, styled to match maxpavingkc.com.

## Two ways to run it

| | Local mode | Server mode (recommended for the company) |
|---|---|---|
| How | Open `manage/` from any static server (e.g. `python -m http.server` in the repo, then `/manage/`) | `node manage/server/server.mjs` (Node 18+, no installs) |
| Data | This browser only | One shared copy on the server, synced to everyone within 20 s |
| Logins & roles | — | Owner, General manager, Office, Estimator, Foreman, Crew |
| QuickBooks | CSV exports | Live: customers, estimates, invoices, approved time out; payments in |

The panel detects which mode it's in automatically. The GitHub Pages copy runs in local mode as a demo with sample data. It has no sign-in: anyone with the link lands on the owner's view, and what they change stays in their own browser.

**Sample company.** The people on the website's team page appear with their real name, title and work contact only. Everyone else, and every customer, job and dollar, is made up. Sample dates follow today's date: a demo copy older than a week refreshes itself, and records the visitor added are kept.

**Connect to QuickBooks.** The button on the Accounting page is a placeholder in local mode. The working connection is in server mode, below.

### Starting the server
1. Copy `manage/server/.env.example` to `manage/server/.env` and fill it in. `APP_SECRET` is required; the QuickBooks keys are optional at first.
2. Run `node manage/server/server.mjs` and open the address it prints. The default is http://localhost:8790.
3. Create the **owner** login. You can start empty, with sample data, or with the data saved in your browser.
4. Add everyone else under **Settings → Users** and link each login to a person on the crew list so their time clock works.

Data lives in `manage/server/data/`, which git ignores. **Back that folder up.** It is the company's database.

For `manage.maxpavingkc.com`, run the same command on a small server or VM behind HTTPS (Caddy or nginx), and set `PUBLIC_URL=https://manage.maxpavingkc.com`. The panel must **not** be served from GitHub Pages in server mode.

### Connecting QuickBooks Online
1. Create an app at https://developer.intuit.com (QuickBooks Online, accounting scope).
2. Add the redirect URI `PUBLIC_URL/api/qbo/callback`. Settings → QuickBooks shows the exact value to copy.
3. Put the Client ID and Secret in `.env`. Use `QBO_ENV=sandbox` with the Development keys first, then switch to the Production keys once Intuit's app assessment is approved.
4. In the panel go to **Settings → QuickBooks**, press Connect, and then:
   - map Asphalt / Concrete / Excavation / General work to your QuickBooks products/services;
   - link each person to their QuickBooks employee.

**What syncs:**
- Customers.
- Jobs, as sub-customers, so job profit shows up in QuickBooks reports.
- Estimates and invoices, one click each.
- Approved time, as TimeActivity entries for payroll.
- Payments recorded in QuickBooks come back every 15 minutes, or on demand.

Tokens are encrypted at rest. Intuit rotates the refresh token, and the server always keeps the newest one. At Max Paving's size the API is free: the Builder tier allows 500,000 read calls a month.

## What's in it

The research behind these choices is summarised at the bottom.

**Owner view** (owner and general manager)
- Revenue, gross margin, net profit, signed work left, money owed and cash on hand, for the month, quarter, year or last 12 months, each against the same time last year and your goals.
- Map of crews and jobs, who is on the clock, revenue and profit by month, what needs attention, a summary of each department, job profit from the lowest up, and who owes money. Prints as a one-page summary.
- **Today** is the office's screen: crews and clock-ins, paving weather and the full needs-attention list.
- **Foremen and crew** get *My day* instead: today's job with directions, planned materials, the time clock, breaks, location sharing and time off. They never see prices or pay.

**Live map**
- Open jobs and everyone on the clock, with "on site", "on the road", "on break" or "not sharing", and when each phone was last seen. Trails for today, and an aerial view.
- A job lands on the map from its address, or you can place it by hand.

**Sales & marketing**
- Lead board you can drag cards across, with a reason recorded for lost jobs. Won and lost show the last 60 days.
- Close rate, average job, how fast leads are called back, and results by source, service and estimator.
- Campaigns: what each mailer, sign or ad cost and the work it brought in.
- Repeat work: finished jobs due for upkeep, and customers not heard from in a year.
- Prospects map with the add flow and contact log. Customers with history and balances.

**Estimates** — four steps, each on its own screen:
1. **Takeoff.** Start from a job-type template (commercial mill & overlay, patch & base repair, new lot, residential driveway, concrete flatwork/curb/ADA, dumpster pad, excavation), a past estimate, or blank.
   - Measure named areas on the aerial: area, cut-outs for islands and buildings, perimeter, tie-in edges where new paving meets old (these drive the saw-cut LF), linear runs and counts.
   - Record site-visit notes: surface, access and phasing, drainage, condition.
2. **Pricing.** Lines stay **linked to the measured areas**: re-measure and every linked line updates, with an optional extra % for overbreak.
   - **Quick-add** box (press `/`) searches assemblies and cost-book items.
   - Assemblies calculate hot-mix tons, tack, base, concrete CY, crew days, man-hours and trucking.
   - Price = cost + overhead + target margin, with margin and markup shown side by side and $/SY.
   - Good / Better / Best options and add-ons.
   - Customer view hides costs. Per-line customer and internal notes.
3. **Review.**
   - **"Did you address it?" checklist:** filtered by job type, each item answered Included / Excluded / N/A — mobilization, traffic control, 811, permits, saw cut, base repair, drainage, structures, ADA, striping, escalation, concrete joints/cure/pump, undercut, swell…
   - **Sanity checks:** zero-quantity lines, below-cost lines, no mobilization, under the minimum job charge (one click adds an adjustment), unit prices >25% off past won jobs, stale or placeholder cost book.
   - **Margin guardrails:** warning under 20%; under 15% needs the owner's approval with a reason.
   - Optional second look by the other estimator.
4. **Proposal.** Scope of work generated from the priced lines (editable), plus an exclusions & clarifications library.
   - Excluded checklist items are added automatically.
   - Deposit, retainage and validity terms.
   - Optional **asphalt escalation clause** tied to the MoDOT index.
   - Live preview; prints to PDF.

**Sending locks the prices.** Any change after that is a lettered **revision** (Rev B, C…) with a note, and the history shows what changed. Accepting turns the estimate into a job, splitting it into phases (e.g. Milling → Asphalt paving → Striping) with material orders already sized.

**Jobs** — every job moves through seven stages: Sold → Getting ready → Scheduled → In progress → Punch & walkthrough → Invoiced → Closed (plus On hold / Cancelled). Each job shows **one next action**. The job page has these tabs:
- **Overview:**
  - stage tracker;
  - health chips: Ready (checklist), Schedule, Money, Billing;
  - site packet: contact, gate code, notes;
  - 811 & permit status;
  - copy-ready customer messages: date confirmed, day before, rain-out, keep-off, review request.
- **Phases & orders:** each phase has its own crew, dates and start time, plus a **readiness checklist**:
  - 811 ticket with legal dig and start-by dates worked out under Missouri/Kansas rules;
  - permit;
  - material ordered;
  - striping sub confirmed;
  - customer told.

  Each phase also carries its **material order**: supplier, mix, tons/CY, first load, trucks or pump, status, confirmation #. Striping can't be booked until the paving has cured (14 days, adjustable).
- **Change orders:** extra work found in the field (from the daily report) or added by the office, priced, then approved in writing. Approved ones raise the contract and the budget, and pending ones hold up the final invoice. Printable for signature.
- **Closeout:** punch list (Open → Fixed → Verified); final walkthrough sign-off with a printable sheet; closeout checklist (final invoice, paid, no pending COs, lien waivers, permit final, warranty letter, photos, review request).
- **Costs:** budget vs actual by cost type and production, including change-order cost. Includes vendor bills. Flagged *At risk* when the forecast passes 110% of budget.
- **Field:** that job's daily reports and time.
- **Billing.**

**Schedule** — phases, not whole jobs, are what gets scheduled:
- **Board:**
  - crews × days, with a row for subs (striping, sealcoat);
  - a tray of phases waiting for a date — drag, or click then click a day;
  - **soft readiness gate:** placing a phase that isn't ready lists what's missing and asks for a reason, rather than blocking;
  - **rain day:** pushes a crew's remaining phases back a working day and flags the material orders to call;
  - conflict outlines: open checklist items this week, expired CDL, equipment down, overlap, no-go weather, striping too soon.
- **Tomorrow:** each crew's dispatch sheet — where, start time, contact, access, work, material, 811, crew and equipment. It has a "copy for foreman" text, the day's material orders to place or confirm, and a list of orders that moved and need a call. Printable.

**Crew & time**
- Foreman crew clock-in and clock-out, with job and cost code pre-filled from the schedule. Clock-out asks about injuries and break minutes. Location is stamped only when chosen.
- Weekly timesheets with overtime after 40 hours. Approving a week locks it for payroll; it then goes out by CSV or to QuickBooks.
- 2-minute **daily reports**:
  - crew, man-hours (from the clock), hot-mix, base and concrete, truck hours;
  - quantity done and % complete;
  - equipment hours (which advance the hour meters);
  - four yes/no checks: injury, delay, visitor, extra work (a description of the extra work becomes a pending change order for the office to price);
  - which phase, and "this phase is finished" (which moves the job toward punch & walkthrough);
  - foreman signature; printable.
- Unpaid breaks from the phone, counted into the hours.
- **People:** a page for each person with job details, pay (office only), licenses and training, gear and vehicle, hours by job, time off, safety, and a paperwork checklist. Don't store Social Security, bank or medical details here.
- **Time off:** requests from the phone, approvals, and who's out for the next four weeks.
- **Safety:** toolbox talks, near misses, injuries and damage, each with a follow-up date.

**Accounting**
- Profit and loss by month, with overhead by category.
- Invoices from jobs (progress %, remaining balance, or full scope lines), payments, retainage and who owes what.
- Bills: vendor bills go to a job or to overhead. Enter the plant's tons and Production compares them with what the crew reported.
- Job profit: cost so far, forecast, and whether you've billed ahead of the work or behind it.
- Cash flow: a 13-week forecast from open invoices, scheduled work, bills, pay and usual overhead. Type in the bank balance to start it.
- Payroll: approved hours and estimated gross pay to download. It does not run payroll.

**Production overview, equipment and documents**
- Today's scoreboard, jobs by stage, tons per crew-hour, margin by kind of work, missing daily reports.
- Equipment hours and service status. Company documents: COIs, licenses, bonds, vendor registrations.
- Warranty tracker for the one-year workmanship warranty.

**Settings**
- Company and rules (goals, employee locations, weather, terms, warranty, overtime).
- **Crew rates**, which drive estimate labor and equipment.
- **Cost book**: your unit costs.
- **Assemblies** and estimating defaults.
- Users, QuickBooks, and data (backup / import / clear sample).

## Employee locations

- Recorded only when all of these are true: the person turned sharing on for themselves, they are clocked in, they are not on a break, and the panel is open on their phone. The server refuses anything else, and the office can't turn sharing on for someone.
- **A web page can't track a locked phone or one with the panel closed.** The map therefore shows "last seen". Continuous tracking needs a phone app, or a GPS unit in each truck. Those could feed the same map later.
- It needs server mode over HTTPS. The demo in local mode shows made-up positions.
- Owner, manager and office see everyone. A foreman or crew member sees only their own points.
- Points are deleted after 90 days (Settings).
- Give each person a written notice and get a signature before turning this on. Missouri has a new law on tracking devices, RSMo 565.260, taking effect July 1, 2027. Have an attorney review the notice.

## Who sees what

The table in `js/roles.js` and the one in `server/server.mjs` must match. The server enforces it.

- **Owner:** everything, including logins. **General manager:** the same, without logins. **Office:** everything except the owner view and logins.
- **Estimator:** sales, jobs and the schedule. No accounting, pay or locations.
- **Foreman:** crew clock, daily reports, equipment and safety. No prices.
- **Crew:** their own time, time off and the schedule.

In local mode, **View as** in the top bar previews each role.

## Files
```
manage/
  index.html, app.css           shell + styles
  js/main.js                    boot, sign-in, routing, events
  js/store.js                   local/server data store and sync
  js/calc.js                    estimating engine, job costing, overtime
  js/derive.js                  balances, statuses, the needs-attention queue
  js/biz.js                     profit, job forecasts, cash, sales and crew numbers (one place)
  js/charts.js                  the charts
  js/nav.js, js/roles.js        the menu, and who can use what
  js/track.js                   location sharing on the phone
  js/seed.js, seed-history.js,
  js/seed-more.js               default cost book / crews / assemblies + sample company
  js/ui.js, js/core.js          shared UI and helpers
  js/weather.js                 National Weather Service forecast + go/no-go rules
  js/views/*.js                 one file per section
  server/server.mjs             logins, roles, shared data, QuickBooks (no dependencies)
```

## Notes
- **Placeholders:** sample costs and crew rates are placeholders. Replace them in Settings → Cost book and Crews & rates before pricing real work.
- **Rules of thumb:** weather rules (asphalt 50 °F+, concrete overnight 40 °F+) and the 110 lb/SY-inch hot-mix figure are rules of thumb. The project spec and your mix design govern.
- **Third-party services:**
  - Address lookup uses OpenStreetMap's free Nominatim service, fine for one-at-a-time use.
  - The aerial imagery is Esri World Imagery; check Esri's terms before heavy commercial use.
  - The forecast is from api.weather.gov.
- **811 rules** are built in as Missouri RSMo 319.026 (2–10 working days' notice, effective 8/28/2025) and Kansas K.S.A. 66-1804 (2 full working days; valid 20 days after the start). Always go by the dates on the ticket. The Missouri notice days are a setting.
- **Escalation clause wording** follows the MoDOT asphalt price index method. Have an attorney look at it before relying on it.
- **Not built yet:**
  - editing job-type templates in Settings (they ship with the panel);
  - photos on daily reports;
  - customer e-sign links and texting;
  - pulling website quote-form submissions straight into Leads.

## Record keeping to confirm with your accountant or attorney
- Payroll and time records: 3 years.
- I-9: the later of 3 years after hire or 1 year after leaving.
- CDL driver files: while employed plus 3 years.
- Missouri public works: OSHA 10 within 60 days on site. Certified payroll applies to projects over $75,000.

## Research behind it

**Starting goals** (gross margin 20%, net 7%, close rate 30%, paid in 45 days) come from general industry articles that vary a lot: gross 15–25%, net about 6–7%, overhead 8–15%, close rate around 25% on private work and 10% on public, about 55 days to get paid. Treat them as placeholders and set your own in Settings.

The design borrows from:
- **Paving tools:** OneCrew, Bitumio, SiteRecon / Go iPave, HCSS HeavyBid and HeavyJob, LMN.
- **Plant and truck tools:** Command Alkon, FleetWatcher.
- **Field-service and time tools:** Jobber, ServiceTitan, Workyard, Knowify, FieldCamp, busybusy, ClockShark, QuickBooks Time, Raken, Procore.
- **Employee records:** BambooHR.

What it borrows:
- assemblies driven by measured quantities;
- trucking cycle maths;
- loaded rates with margin and markup shown side by side;
- a sold-work queue feeding a crew board;
- foreman crew clock-in;
- prefilled daily reports;
- estimate-vs-actual flagged at 110%;
- weekly approve → lock → QuickBooks;
- billed ahead or behind for each job, and a 13-week cash forecast;
- plant tons checked against placed tons;
- a live crew and job map that stops when people clock out;
- Good/Better/Best quotes;
- an owner home that shows only what needs action.

What reviewers complain about in those tools, and this panel avoids:
- heavy-civil complexity;
- disconnected modules;
- per-seat pricing that locks out the field;
- cluttered screens.
