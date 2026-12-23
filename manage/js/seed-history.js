/* Two years of made-up history for the sample company, so the owner view, charts and lists have something to show.
   Every name, amount and location here is invented. Nothing is made up about the real people on the team:
   history, pay, hours and locations only use the fictional crew (sp0–sp7) and fictional estimators. */
import { today, addDays, addMonths, monday, parse, sampleAgo as ago } from './core.js';

export const SAMPLE_VERSION = 7;
const X = { sample: true };
// Small seeded random so the sample company is the same on every computer.
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const PLACES = [['Lee\'s Summit, MO', 38.915, -94.378], ['Independence, MO', 39.087, -94.415], ['Blue Springs, MO', 39.017, -94.281], ['Grain Valley, MO', 39.015, -94.198], ['Kansas City, MO', 39.09, -94.57], ['Liberty, MO', 39.246, -94.419], ['Olathe, KS', 38.881, -94.819], ['Overland Park, KS', 38.965, -94.67], ['Lenexa, KS', 38.954, -94.77], ['Oak Grove, MO', 39.005, -94.129]];
const BUYERS = [
  ['Tri-County Storage', 'Commercial'], ['Maple Court HOA', 'HOA / Multifamily'], ['Grandview Retail Center', 'Commercial'], ['Stonebridge Apartments', 'HOA / Multifamily'], ['Heartland Freight', 'Industrial / Warehouse'], ['First Street Church', 'Church / Nonprofit'],
  ['Kline General Contracting', 'General contractor'], ['Bluff View Offices', 'Commercial'], ['Parker residence', 'Residential'], ['Nguyen residence', 'Residential'], ['Sample City Public Works', 'Municipality'], ['Sample School District', 'Municipality'], ['Osage Distribution', 'Industrial / Warehouse'], ['Reyes residence', 'Residential'],
];
const WORK = {
  Asphalt: [['parking lot overlay', 62000], ['access drive paving', 38000], ['lot patching', 14500], ['private road repave', 71000], ['loading area repave', 47000]],
  Concrete: [['truck apron', 34000], ['curb & sidewalk', 29000], ['dumpster pad', 11500], ['ADA ramps', 9800], ['dock slab replacement', 43000]],
  Excavation: [['site grading', 21000], ['drainage & base repair', 16500]],
  Residential: [['driveway replacement', 12500], ['walk & patio', 7800]],
};
const SEASON = [.35, .35, .75, 1.1, 1.3, 1.35, 1.25, 1.3, 1.25, 1.25, .9, .5];
const OVERHEAD = [['Office pay', 10900, 'Office payroll'], ['Insurance', 3800, 'Sample Insurance Agency'], ['Rent & utilities', 2600, 'Sample Properties'], ['Fuel', 3200, 'Sample Fuel Co.'], ['Repairs & maintenance', 2300, 'Sample Diesel Repair'], ['Software & phones', 420, 'Sample Wireless'], ['Marketing', 650, 'Sample Print Shop']];

export function sampleHistory(base) {
  const r = rng(153), t = today(), d = n => addDays(t, n), pick = a => a[Math.floor(r() * a.length)], between = (a, b) => a + (b - a) * r();
  const wkday = s => { const w = parse(s).getDay(); return w === 6 ? addDays(s, -1) : w === 0 ? addDays(s, 1) : s; };
  const at = (day, h, m = 0) => { const x = parse(day); x.setHours(h, m, 0, 0); return x.toISOString(); };
  const round = n => Math.round(n / 50) * 50;

  /* customers + finished jobs, their leads and invoices */
  const customers = BUYERS.map(([name, type], i) => ({ id: 'hc' + i, name, type, contact: type === 'Residential' ? 'Homeowner' : 'Property manager', phone: `(816) 555-02${String(30 + i)}`, email: '', address: PLACES[i % PLACES.length][0], notes: '', ...X }));
  const campaigns = [
    { id: 'cp1', name: 'Spring parking-lot mailer', channel: 'Mailer', start: addMonths(t, -9), end: addMonths(t, -8), cost: 2850, notes: '1,200 postcards to property managers.', ...X },
    { id: 'cp2', name: 'Yard signs on finished jobs', channel: 'Yard signs', start: addMonths(t, -11), end: '', cost: 740, notes: 'Ask the customer first; pick up after 30 days.', ...X },
    { id: 'cp3', name: 'Website & Google profile', channel: 'Google / website', start: addMonths(t, -12), end: '', cost: 3600, notes: '', ...X },
    { id: 'cp4', name: 'Winter budget-season emails', channel: 'Networking / chamber', start: d(18), end: d(60), cost: 400, notes: 'Boards set next year’s pavement budget in January.', ...X },
  ];
  const sources = [['Website form', 'cp3'], ['Referral', ''], ['Repeat customer', ''], ['Phone call', ''], ['Website form', 'cp3'], ['Referral', '']];
  const estimators = ['Pat Rivera', 'Sam Cole'];
  const jobs = [], leads = [], invoices = [];
  let n = 100, inv = 1700;
  for (let back = 24; back >= 1; back--) {
    const first = addMonths(t.slice(0, 8) + '01', -back), mon = parse(first).getMonth(), count = Math.max(1, Math.round(SEASON[mon] * (back > 12 ? 3.4 : 4)));
    for (let k = 0; k < count; k++) {
      const ci = Math.floor(r() * customers.length), c = customers[ci], type = c.type === 'Residential' ? 'Concrete' : r() < .52 ? 'Asphalt' : r() < .8 ? 'Concrete' : 'Excavation';
      const [what, size] = pick(c.type === 'Residential' ? WORK.Residential : WORK[type]), place = PLACES[ci % PLACES.length];
      const value = round(size * between(.7, 1.35)), marginPct = { Asphalt: .2, Concrete: .25, Excavation: .15 }[type] + (c.type === 'Residential' ? .05 : 0) + between(-.09, .08);
      const done = wkday(addDays(first, 4 + Math.floor(r() * 23))), start = wkday(addDays(done, -Math.ceil(value / 16000))), id = 'h' + ++n;
      const budget = round(value * (1 - marginPct - between(-.04, .05)));
      jobs.push({ id, number: 'J-0' + (n + 380), name: `${c.name.replace(' residence', '')} ${what}`, customerId: c.id, estimateId: '', address: place[0], lat: +(place[1] + between(-.02, .02)).toFixed(5), lng: +(place[2] + between(-.025, .025)).toFixed(5), type, crewId: type.toLowerCase(), start, end: done, status: 'Complete', value, budget: { total: budget }, finalCost: round(value * (1 - marginPct)), completed: done, pct: 100, notes: '', closeout: { walkthroughOn: done, walkthroughBy: 'Customer', waivers: true, warrantyLetter: true, photos: true, review: r() < .5, closedOn: addDays(done, 20) }, ...X });
      const created = addDays(start, -Math.floor(between(18, 60))), src = c.type === 'Municipality' ? ['Bid invitation', ''] : back < 9 && r() < .22 ? ['Marketing outreach', 'cp1'] : back < 11 && r() < .2 ? ['Drive-by', 'cp2'] : pick(sources);
      leads.push({ id: 'hl' + n, created, contactedOn: addDays(created, r() < .82 ? 1 : 4), closedOn: addDays(created, 12), name: c.contact, company: c.type === 'Residential' ? '' : c.name, phone: c.phone, email: '', service: { Asphalt: 'Commercial Asphalt', Concrete: c.type === 'Residential' ? 'Residential Concrete' : 'Commercial Concrete', Excavation: 'Excavation & Site Prep' }[type], propertyType: c.type, address: place[0], source: src[0], campaignId: back <= 12 ? src[1] : '', assignedTo: pick(estimators), siteVisit: '', status: 'Won', jobId: id, value, notes: '', ...X });
      // Bigger jobs bill in two parts.
      const issued = addDays(done, 2), parts = value > 40000 ? [[.4, wkday(start)], [.6, issued]] : [[1, issued]];
      parts.forEach(([share, day], pi) => { const amount = round(value * share), late = back <= 2 && pi === parts.length - 1 && r() < .4, due = addDays(day, 30); const unpaid = late || due > d(-3); invoices.push({ id: `hi${n}-${pi}`, number: 'INV-' + ++inv, jobId: id, customerId: c.id, issued: day, due, lines: [{ desc: parts.length > 1 ? (pi ? 'Balance of contract' : 'Progress billing, 40%') : 'Contract price', qty: 1, unit: 'LS', price: amount, cat: type }], amount, paid: unpaid ? 0 : amount, payments: unpaid ? [] : [{ date: addDays(day, Math.floor(between(18, 52))), amount, method: 'Check' }], notes: '', ...X }); });
    }
    const losses = Math.round(count * between(1.4, 2.4));
    for (let k = 0; k < losses; k++) {
      const created = addDays(first, Math.floor(r() * 26)), src = pick(sources), camp = back < 9 && r() < .15 ? ['Marketing outreach', 'cp1'] : back < 11 && r() < .12 ? ['Drive-by', 'cp2'] : r() < .08 ? ['Bid invitation', ''] : src, svc = pick(['Commercial Asphalt', 'Residential Concrete', 'Residential Concrete', 'Commercial Asphalt', 'Commercial Concrete', 'Excavation & Site Prep']);
      leads.push({ id: `hx${back}-${k}`, created, contactedOn: addDays(created, r() < .75 ? 1 : 5), closedOn: addDays(created, 21), name: 'Sample contact', company: /Residential/.test(svc) ? '' : `Sample property ${back}${k}`, phone: '', email: '', service: svc, propertyType: /Residential/.test(svc) ? 'Residential' : 'Commercial', address: pick(PLACES)[0], source: camp[0], campaignId: back <= 12 ? camp[1] : '', assignedTo: pick(estimators), siteVisit: '', status: 'Lost', lostReason: pick(['Price', 'Price', 'Price', 'No response', 'No response', 'Timing', 'Went with someone else', 'Budget cut']), notes: '', ...X });
    }
  }

  /* overhead and job bills */
  const bills = [];
  for (let back = 24; back >= 0; back--) OVERHEAD.forEach(([category, amt, vendor], i) => {
    const date = addDays(addMonths(t.slice(0, 8) + '01', -back), 2 + i * 3); if (date > t) return;
    const amount = Math.round(amt * between(.9, 1.12) * (category === 'Fuel' ? SEASON[parse(date).getMonth()] + .2 : 1) * (back > 12 ? .92 : 1)), due = addDays(date, 15), paid = due < d(-1);
    bills.push({ id: `ho${back}-${i}`, vendor, ref: '', kind: 'Overhead', category, jobId: '', costType: '', date, due, amount, paid: paid ? amount : 0, paidOn: paid ? due : '', notes: '', ...X });
  });
  const JB = (id, vendor, jobId, costType, day, amount, x = {}) => ({ id, vendor, ref: '', kind: 'Job', category: '', jobId, costType, date: d(day), due: d(day + 30), amount, paid: 0, paidOn: '', notes: '', ...X, ...x });
  bills.push(JB('hb1', 'Sample Milling Co.', 'j1', 'Subcontract', -1, 4900, { ref: '7731' }), JB('hb2', 'Sample Ready Mix', 'j7', 'Material', -2, 5340, { ref: '20418' }), JB('hb3', 'Sample Trucking LLC', 'j1', 'Trucking', -1, 2085, { ref: 'T-118', due: d(6) }), JB('hb4', 'Sample Quarry', 'j7', 'Material', -5, 1460, { ref: '5590', due: d(-2) }), JB('hb5', 'Sample asphalt plant', 'j8', 'Material', -11, 13260, { ref: '8812', tons: 170, due: d(12) }));

  /* two more jobs: one being poured today, one paved last week */
  jobs.push(
    { id: 'j7', number: 'J-1005', name: 'Cedar Court curb & sidewalk', customerId: 'hc1', estimateId: '', address: 'Independence, MO', lat: 39.0921, lng: -94.4052, type: 'Concrete', crewId: 'concrete', status: 'Active', value: 34600, budget: { total: 26300, cost: { Labor: 9800, Material: 10900, Equipment: 3100, Trucking: 1100, Subcontract: 0, Other: 1400 }, manHours: 240, cy: 41, hmaTons: 0, baseTons: 60, truckHrs: 10 }, completed: '', pct: 55, notes: 'Keep one entrance open for residents.', site: { contact: 'Property manager', phone: '(816) 555-0231', gate: '', notes: '' }, locate: { state: 'MO', ticket: '26101190', called: d(-9) }, permit: { needed: 'no' }, ...X,
      phases: [{ id: 'p71', type: 'Curb & gutter', name: 'Tear out & form', crewId: 'concrete', start: wkday(d(-4)), end: wkday(d(-2)), days: 3, status: 'Done', notes: '', order: null }, { id: 'p72', type: 'Concrete flatwork', name: 'Pour curb & walk', crewId: 'concrete', start: t, end: d(1), days: 2, status: 'Planned', startTime: '07:00', notes: '', notifiedOn: d(-5), order: { kind: 'concrete', supplier: 'Sample Ready Mix', product: '4000 psi', qty: 22, unit: 'CY', time: '07:30', status: 'Delivered', confirmation: '' } }] },
    { id: 'j8', number: 'J-0998', name: 'Bluff View access drive', customerId: 'hc7', estimateId: '', address: 'Blue Springs, MO', lat: 39.0246, lng: -94.2731, type: 'Asphalt', crewId: 'asphalt', start: wkday(d(-13)), end: wkday(d(-11)), status: 'Complete', value: 41800, budget: { total: 32400 }, completed: wkday(d(-11)), pct: 100, notes: '', retainageHeld: 4180, closeout: { walkthroughOn: wkday(d(-10)), walkthroughBy: 'Property manager', warrantyLetter: true }, ...X },
  );
  invoices.push({ id: 'hi-j7', number: 'INV-2090', jobId: 'j7', customerId: 'hc1', issued: d(-6), due: d(24), lines: [{ desc: 'Progress billing, 35%', qty: 1, unit: 'LS', price: 12100, cat: 'Concrete' }], amount: 12100, paid: 0, notes: '', ...X }, { id: 'hi-j8', number: 'INV-2088', jobId: 'j8', customerId: 'hc7', issued: d(-9), due: d(21), lines: [{ desc: 'Contract price less 10% retainage', qty: 1, unit: 'LS', price: 37620, cat: 'Asphalt' }], amount: 37620, paid: 0, notes: '', ...X });
  leads.push({ id: 'hl-j7', created: d(-41), contactedOn: d(-40), closedOn: d(-22), name: 'Property manager', company: 'Maple Court HOA', phone: '(816) 555-0231', email: '', service: 'Concrete Repair & Replacement', propertyType: 'HOA / Multifamily', address: 'Independence, MO', source: 'Repeat customer', assignedTo: estimators[0], status: 'Won', jobId: 'j7', value: 34600, notes: '', ...X });

  /* daily reports for tons per hour, seven weeks of approved time, today's clock and locations */
  const logs = [], time = [], asphalt = ['sp0', 'sp1', 'sp2', 'sp3'], concrete = ['sp4', 'sp5', 'sp6'], wk = monday(t);
  const recent = jobs.filter(j => j.finalCost && j.completed > d(-75));
  const T = (id, staffId, jobId, code, day, h, extra = {}) => ({ id, staffId, jobId, costCode: code, date: day, start: at(day, 7), end: at(day, 7 + Math.floor(h + .5), h % 1 ? 0 : 30), breakMin: 30, hours: h, status: 'approved', source: 'crew', notes: '', ...X, ...extra });
  for (let w = 7; w >= 1; w--) for (let i = 0; i < 5; i++) {
    const day = addDays(wk, -7 * w + i); if (r() < .14) continue; // rained out
    const h = pick([8, 8.5, 9, 9.5]), ja = recent.length ? recent[(w * 2) % recent.length].id : '', jc = recent.length ? recent[(w * 2 + 1) % recent.length].id : '';
    asphalt.forEach(s => time.push(T(`ht${w}${i}${s}`, s, ja, 'Asphalt paving', day, h)));
    concrete.forEach(s => time.push(T(`ht${w}${i}${s}`, s, jc, 'Concrete flatwork', day, h - .5)));
    if (i < 4) time.push(T(`ht${w}${i}sp7`, 'sp7', i % 3 ? jc : '', i % 3 ? 'Excavation & grading' : 'Shop / yard', day, 8));
  }
  [[-13, 82, 9], [-12, 88, 9.5]].forEach(([n0, tons, h], i) => { const day = wkday(d(n0)); logs.push({ id: 'hg' + i, date: day, jobId: 'j8', crewId: 'asphalt', foremanId: 'sp0', weather: 'Clear, 58°F', crewCount: 4, manHours: h * 4, hmaTons: tons, baseTons: 0, concreteCY: 0, truckHours: 16, qtyDone: 720 + i * 40, qtyUnit: 'SY', qtyDesc: '2" surface', equipment: [], notes: '', signedBy: 'Tony Alvarez', ...X }); });
  for (let w = 1; w <= 6; w++) { const day = addDays(wk, -7 * w + 1), tons = Math.round(between(140, 235)), jx = recent.length ? recent[w % recent.length].id : 'j8'; logs.push({ id: 'hp' + w, date: day, jobId: jx, crewId: 'asphalt', foremanId: 'sp0', weather: 'Clear', crewCount: 4, manHours: 36, hmaTons: tons, baseTons: 0, concreteCY: 0, truckHours: 20, qtyDone: Math.round(tons * 8.4), qtyUnit: 'SY', qtyDesc: 'Surface mix', equipment: [], delay: w === 3, notes: w === 3 ? 'Plant was down for an hour.' : '', signedBy: 'Tony Alvarez', ...X }); }
  logs.push({ id: 'hq1', date: wkday(d(-2)), jobId: 'j7', crewId: 'concrete', foremanId: 'sp4', weather: 'Cloudy', crewCount: 3, manHours: 26, hmaTons: 0, baseTons: 30, concreteCY: 19, truckHours: 4, qtyDone: 260, qtyUnit: 'LF', qtyDesc: 'Curb poured', equipment: [], notes: '', signedBy: 'Eli Carter', ...X });
  const open = (id, s, jobId, code, h, m) => ({ id, staffId: s, jobId, costCode: code, date: t, start: ago(h * 60 + m), end: '', breakMin: 0, hours: 0, status: 'open', source: 'crew', notes: '', ...X });
  time.push(open('hn4', 'sp4', 'j7', 'Concrete flatwork', 3, 10), open('hn5', 'sp5', 'j7', 'Concrete flatwork', 3, 8), open('hn7', 'sp7', 'j5', 'Travel / mobilization', 0, 50));

  /* give the base sample's open jobs a place on the map, and leads a first-call date */
  const where = { j1: [38.9478, -94.4025], j2: [39.0169, -94.2816], j3: [38.8814, -94.8191], j4: [39.0149, -94.1983], j5: [39.0732, -94.4391], j6: [39.1664, -94.6131] };
  base.jobs.forEach(j => { if (where[j.id]) [j.lat, j.lng] = where[j.id]; });
  base.staff.filter(p => /^sp\d$/.test(p.id) && !p.hired).forEach((p, i) => Object.assign(p, {
    employment: 'Full time', hired: d(-[2360, 1510, 1120, 410, 1980, 760, 230, 2890][i % 8]), timeOffDays: [15, 10, 10, 5, 15, 10, 5, 15][i % 8], reviewOn: d([48, 95, 130, 21, 60, 160, 75, 110][i % 8]),
    emergency: 'Sample contact, (816) 555-01' + (60 + i), shirt: ['XL', 'L', 'M', 'L', 'XL', 'M', 'L', 'XXL'][i % 8], boots: String(9 + i % 4), ppeOn: d(-90 + i * 6), vehicle: i % 4 ? '' : `Truck ${i / 4 + 1}`, issued: i % 4 ? '' : 'Yard key, fuel card',
    paperwork: { i9: true, w4: true, handbook: i !== 6, driver: (p.certs || []).some(c => /CDL/.test(c.name)), locationNotice: i !== 3 },
    shareLocation: i !== 3, shareSince: i !== 3 ? d(-60) : '',
  }));
  const mil = base.jobs.find(j => j.id === 'j4'); if (mil) Object.assign(mil, { budget: { total: 8200 }, finalCost: 8450 });
  base.leads.forEach(l => { if (l.status !== 'New' && !l.contactedOn) l.contactedOn = addDays(l.created, 1); if (l.status === 'Lost') { l.closedOn = addDays(l.created, 9); l.lostReason = 'Went with someone else'; } });

  // Tracks: a short breadcrumb for today's shift, for the fictional crew only.
  const J1 = where.j1, J7 = [39.0921, -94.4052], J5 = where.j5, near = (p, s) => [+(p[0] + between(-s, s)).toFixed(5), +(p[1] + between(-s, s)).toFixed(5)];
  const trackFor = (tm, pts) => ({ id: tm.id, staffId: tm.staffId, jobId: tm.jobId, date: t, pts: pts.map(([p, min]) => ({ lat: p[0], lng: p[1], at: ago(min), acc: 12 })), ...X });
  const today1 = base.time.filter(x => !x.end), walk = (p, last) => [150, 120, 90, 60, 40, last].filter((m, i, a) => i === a.length - 1 || m > last).map(m => [near(p, .0009), m]);
  const tracks = today1.map((tm, i) => trackFor(tm, walk(J1, [3, 5, 47, 4][i] || 5))).filter((_, i) => i !== 3);
  tracks.push(trackFor(time.find(x => x.id === 'hn4'), walk(J7, 2)), trackFor(time.find(x => x.id === 'hn5'), walk(J7, 6)));
  const yard = [39.0098, -94.2196], leg = [[yard, 46], [[39.0168, -94.2531], 34], [[39.0312, -94.3104], 22], [[39.0452, -94.3687], 11], [[39.0588, -94.4058], 3]];
  tracks.push(trackFor(time.find(x => x.id === 'hn7'), leg));
  void J5;

  /* time off and safety */
  const timeoff = [
    { id: 'to1', staffId: 'sp6', type: 'Sick', from: t, to: t, days: 1, status: 'Approved', note: '', requested: d(-1), ...X },
    { id: 'to2', staffId: 'sp1', type: 'Vacation', from: d(12), to: d(16), days: 5, status: 'Requested', note: 'Family trip.', requested: d(-1), ...X },
    { id: 'to3', staffId: 'sp5', type: 'Personal', from: d(8), to: d(8), days: 1, status: 'Requested', note: '', requested: t, ...X },
    { id: 'to4', staffId: 'sp0', type: 'Vacation', from: d(-70), to: d(-66), days: 5, status: 'Approved', note: '', requested: d(-95), ...X },
  ];
  const incidents = [
    { id: 'in1', kind: 'Toolbox talk', date: wkday(d(-1)), jobId: 'j1', title: 'Backing trucks and spotters', who: asphalt, details: 'One spotter per truck, eye contact before moving.', closed: true, ...X },
    { id: 'in2', kind: 'Near miss', date: wkday(d(-6)), jobId: 'j7', title: 'Form stake left standing', who: ['sp5'], details: 'Tripped, not hurt. Stakes now capped.', action: 'Order stake caps for both concrete trucks', followUp: d(-1), closed: false, ...X },
    { id: 'in3', kind: 'Toolbox talk', date: wkday(d(-8)), jobId: '', title: 'Working in the cold', who: [...asphalt, ...concrete], details: '', closed: true, ...X },
    { id: 'in4', kind: 'Property damage', date: d(-84), jobId: jobs[0].id, title: 'Clipped a sprinkler head', who: [], details: 'Repaired same day.', cost: 85, closed: true, ...X },
  ];
  return { customers, jobs, leads, invoices, bills, campaigns, logs, time, tracks, timeoff, incidents };
}
