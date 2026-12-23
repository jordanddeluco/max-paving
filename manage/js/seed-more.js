/* The rest of the sample company: a full crew list, jobs at every stage, and the leads, estimates, bills,
   invoices, hours and reports that go with them. Everything here is made up.
   The five people from the website's team page appear with their real name, title and work contact only.
   Pay, hire dates, reviews, hours, locations and safety records are never invented for them. */
import { uid, today, addDays, monday, parse, sampleAgo as ago } from './core.js';
import { isWorkday, addWorkdays } from './jobflow.js';

const X = { sample: true };
export const SAMPLE_CREW = { id: 'flatwork', name: 'Concrete crew 2', cat: 'Concrete', size: 4, hoursPerDay: 10, avgRate: 28, equipDayCost: 420, color: '#2f6fd0' };
export const SAMPLE_ESTIMATORS = ['Pat Rivera', 'Sam Cole'];

/** People to add before the history is built, so they get hours like everyone else. */
export function morePeople() {
  const d = n => addDays(today(), n);
  return [
    // name, title, crew, pay, licenses, hired (days ago), vehicle, time off days
    ['Luis Herrera', 'Screed operator', 'asphalt', 27, [['OSHA 10', '']], 1290, '', 10],
    ['Kevin Shaw', 'Truck driver', 'asphalt', 28, [['CDL Class A', d(610)], ['DOT medical card', d(190)], ['OSHA 10', '']], 880, 'T-12 tandem dump', 10],
    ['Andre Brooks', 'Concrete foreman', 'flatwork', 33, [['OSHA 30', ''], ['ACI concrete field tech', d(330)], ['First aid / CPR', d(140)]], 1740, 'Truck 3', 15],
    ['Mateo Silva', 'Concrete finisher', 'flatwork', 28, [['OSHA 10', '']], 940, '', 10],
    ['Josh Lane', 'Laborer', 'flatwork', 23, [['OSHA 10', ''], ['Flagger', d(280)]], 150, '', 5],
    ['Carl Jensen', 'Grading foreman', 'excavation', 34, [['OSHA 30', ''], ['CDL Class A', d(420)], ['DOT medical card', d(95)]], 2210, 'Truck 4', 15],
    ['Nate Fisher', 'Truck driver', 'excavation', 28, [['CDL Class A', d(730)], ['DOT medical card', d(260)]], 505, 'T-14 tandem dump', 10],
    ['Rob Keller', 'Shop mechanic', '', 32, [['OSHA 10', ''], ['Forklift', d(365)]], 1880, 'Service truck', 15],
    ['Amy Sutton', 'Office coordinator', '', 25, [['First aid / CPR', d(210)]], 1020, '', 10],
    ['Pat Rivera', 'Estimator', '', 36, [['OSHA 10', '']], 1430, 'Truck 5', 15],
    ['Sam Cole', 'Estimator', '', 35, [['OSHA 10', '']], 690, 'Truck 6', 10],
    ['Tyler Grant', 'Seasonal laborer', 'concrete', 21, [['OSHA 10', '']], 240, '', 0],
  ].map(([name, title, crewId, rate, certs, hired, vehicle, timeOffDays], k) => {
    const i = k + 8, off = name === 'Tyler Grant';
    return {
      id: 'sp' + i, name, title, crewId, rate, phone: `(816) 555-03${10 + i}`, email: `${name.toLowerCase().replace(' ', '.')}@example.com`, active: off ? 'Inactive' : 'Active',
      certs: certs.map(([n, e]) => ({ name: n, number: '', expires: e })), employment: off ? 'Seasonal' : 'Full time', hired: d(-hired), timeOffDays, reviewOn: off ? '' : d(35 + (k * 37) % 210),
      emergency: `Sample contact, (816) 555-03${50 + i}`, shirt: ['L', 'XL', 'XL', 'M', 'L', 'XXL', 'L', 'XL', 'S', 'M', 'L', 'M'][k], boots: String(8 + k % 5), ppeOn: d(-110 + k * 7), vehicle, issued: vehicle ? 'Keys, fuel card' : '',
      paperwork: { i9: true, w4: true, handbook: k !== 4, driver: certs.some(c => /CDL/.test(c[0])), locationNotice: !!crewId && !off }, shareLocation: !!crewId && !off, shareSince: crewId && !off ? d(-55) : '',
      notes: off ? 'Back in April when the season starts.' : '', ...X,
    };
  });
}

export function sampleMore(base, hist) {
  const t = today(), d = n => addDays(t, n), wk = monday(t);
  // W(3) = three working days from now, W(-3) = three working days ago (skips weekends and holidays).
  const W = n => { if (n >= 0) return n ? addWorkdays(t, n) : t; let x = t, k = 0; while (k < -n) { x = addDays(x, -1); if (isWorkday(x)) k++; } return x; };
  const at = (day, h, m = 0) => { const x = parse(day); x.setHours(h, m, 0, 0); return x.toISOString(); };
  const out = { customers: [], jobs: [], leads: [], estimates: [], invoices: [], bills: [], logs: [], time: [], tracks: [], timeoff: [], incidents: [], equipment: [], docs: [], prospects: [] };

  /* ------------------------------------------------ jobs, one or more at every stage */
  let pn = 0;
  const PH = (type, name, crewId, start, end, status, o = {}) => ({ id: 'kp' + ++pn, type, name, crewId, start, end, days: 1, qty: '', unit: '', status, startTime: '07:00', notes: '', order: null, ...o });
  const O = (kind, supplier, product, qty, status, confirmation = '') => ({ kind, supplier, product, qty, unit: kind === 'concrete' ? 'CY' : 'TON', time: '07:00', status, confirmation });
  const J = o => out.jobs.push({ estimateId: '', completed: '', pct: 0, status: 'Active', permit: { needed: 'no' }, notes: '', ...X, ...o });
  const B = (total, L, M, E, T, S, hours, x = {}) => ({ total, cost: { Labor: L, Material: M, Equipment: E, Trucking: T, Subcontract: S, Other: total - L - M - E - T - S }, manHours: hours, hmaTons: 0, baseTons: 0, cy: 0, truckHrs: 0, ...x });
  J({ id: 'k1', number: 'J-1006', name: 'Grandview Retail sidewalk & ramps', customerId: 'hc2', address: 'Kansas City, MO', lat: 38.9983, lng: -94.5316, type: 'Concrete', crewId: 'flatwork', value: 52400, pct: 40, notes: 'Shops stay open. Keep a 5 ft path along the storefronts.',
    budget: B(39900, 15600, 14200, 4600, 2100, 1400, 390, { cy: 58, baseTons: 45, truckHrs: 18 }), site: { contact: 'Property manager', phone: '(816) 555-0232', gate: '', notes: 'Wash out behind building C.' }, locate: { state: 'MO', ticket: '26104417', called: W(-7) },
    phases: [PH('Excavation & grading', 'Tear out old walk', 'flatwork', W(-3), W(-2), 'Done', { notifiedOn: d(-8) }), PH('Concrete flatwork', 'Form & pour walk', 'flatwork', W(-1), W(2), 'Planned', { qty: 3400, unit: 'SF', notifiedOn: d(-8), order: O('concrete', 'Sample Ready Mix', '4000 psi, air entrained', 44, 'Confirmed', 'RM-2291') }), PH('Concrete flatwork', 'Pour 4 ADA ramps', 'flatwork', W(3), W(4), 'Planned', { qty: 4, unit: 'EA', notifiedOn: d(-8), order: O('concrete', 'Sample Ready Mix', '4000 psi, air entrained', 14, 'Placed') })],
    changes: [{ id: 'kc1', number: 'CO-1', desc: 'Two more ramps at the east entrance', amount: 4800, cost: 3350, status: 'Approved', requested: d(-6), approvedOn: d(-4), approvedBy: 'Property manager', source: 'office' }] });
  J({ id: 'k2', number: 'J-1007', name: 'Heartland Freight truck court', customerId: 'hc4', address: 'Kansas City, MO', lat: 39.1318, lng: -94.4892, type: 'Asphalt', crewId: 'excavation', value: 186000, pct: 45, notes: 'Trucks use the north gate while the south half is closed.',
    budget: B(143000, 27500, 61200, 19800, 17500, 12400, 720, { hmaTons: 640, baseTons: 980, truckHrs: 165 }), site: { contact: 'Yard manager', phone: '(816) 555-0234', gate: 'Check in at the guard shack', notes: 'Hard hats and vests on the whole yard.' }, locate: { state: 'MO', ticket: '26103896', called: W(-13) }, permit: { needed: 'yes', number: 'SAMPLE-2207' },
    phases: [PH('Excavation & grading', 'Undercut & grade', 'excavation', W(-9), W(-5), 'Done', { notifiedOn: d(-16) }), PH('Base', 'Place & compact base', 'excavation', W(-4), t, 'Planned', { qty: 5200, unit: 'SY', notifiedOn: d(-16), order: O('rock', 'Sample Quarry', 'AB-3', 980, 'Delivered', 'Q-7718') }), PH('Asphalt paving', 'Pave 4 inches, two lifts', 'asphalt', W(3), W(5), 'Planned', { qty: 5200, unit: 'SY', startTime: '06:30', notifiedOn: d(-2), order: O('asphalt', 'Sample asphalt plant', 'Base mix, then surface mix', 640, 'Placed', 'PO 4478') })],
    changes: [{ id: 'kc2', number: 'CO-1', desc: 'Soft subgrade by dock 6: undercut and replace', amount: 7400, cost: 5200, status: 'Approved', requested: d(-9), approvedOn: d(-7), approvedBy: 'Yard manager', source: 'field' }, { id: 'kc3', number: 'CO-2', desc: 'Add 2 bollards at the scale house', amount: 1900, cost: 1250, status: 'Pending', requested: d(-1), source: 'field' }] });
  J({ id: 'k3', number: 'J-1008', name: 'Stonebridge Apartments overlay, phase 1', customerId: 'hc3', address: 'Independence, MO', lat: 39.0611, lng: -94.3738, type: 'Asphalt', crewId: 'asphalt', value: 148500, notes: 'Work one building at a time so residents can park.',
    budget: B(114300, 23800, 54600, 15200, 11900, 6900, 610, { hmaTons: 705, truckHrs: 110 }), site: { contact: 'Property manager', phone: '(816) 555-0233', gate: '', notes: 'Tow notices go up 48 hours ahead.' }, locate: { state: 'MO', ticket: '26104502', called: W(-1) },
    phases: [PH('Milling', 'Mill 2 inches', 'asphalt', W(6), W(6), 'Planned', { qty: 6100, unit: 'SY', notifiedOn: d(-1) }), PH('Asphalt paving', 'Pave 2 inches', 'asphalt', W(7), W(9), 'Planned', { qty: 6100, unit: 'SY', startTime: '06:30', notifiedOn: d(-1), order: O('asphalt', 'Sample asphalt plant', 'Surface mix', 705, 'Placed', 'PO 4481') })] });
  J({ id: 'k4', number: 'J-1009', name: 'City sidewalk & curb program', customerId: 'hc10', address: 'Kansas City, MO', lat: 39.0787, lng: -94.5463, type: 'Concrete', crewId: 'concrete', value: 96800, notes: 'Public work over $75,000: certified payroll every week.',
    budget: B(75900, 30200, 25800, 7600, 4900, 2900, 700, { cy: 96, baseTons: 120, truckHrs: 40 }), site: { contact: 'City inspector', phone: '(816) 555-0240', gate: '', notes: 'Call for inspection a day before each pour.' }, locate: { state: 'MO', ticket: '26104519', called: W(-1) }, permit: { needed: 'yes', number: 'SAMPLE-ROW-118' },
    phases: [PH('Curb & gutter', 'Replace curb, 420 ft', 'concrete', W(5), W(7), 'Planned', { qty: 420, unit: 'LF', notifiedOn: d(-1), order: O('concrete', 'Sample Ready Mix', 'City curb mix', 32, 'Placed') }), PH('Concrete flatwork', 'Replace walk panels', 'concrete', W(8), W(9), 'Planned', { qty: 5200, unit: 'SF', notifiedOn: d(-1), order: O('concrete', 'Sample Ready Mix', 'City walk mix', 64, 'Placed') })] });
  J({ id: 'k5', number: 'J-1010', name: 'School bus lane repave', customerId: 'hc11', address: 'Olathe, KS', lat: 38.9029, lng: -94.7861, type: 'Asphalt', crewId: 'asphalt', value: 121500, notes: 'Only on days with no school.',
    budget: B(94800, 19400, 45900, 12700, 9900, 5200, 500, { hmaTons: 560, truckHrs: 95 }), site: { contact: 'Facilities director', phone: '(913) 555-0241', gate: '', notes: '' }, locate: { state: 'KS', ticket: '', called: '' }, permit: { needed: '' },
    phases: [PH('Milling', 'Mill bus lane', 'asphalt', W(12), W(12), 'Planned', { qty: 4700, unit: 'SY' }), PH('Asphalt paving', 'Pave bus lane', 'asphalt', W(13), W(14), 'Planned', { qty: 4700, unit: 'SY', order: O('asphalt', '', 'Surface mix', 560, 'Not ordered') })] });
  J({ id: 'k6', number: 'J-1011', name: 'Osage Distribution dock pads', customerId: 'hc12', address: 'Lenexa, KS', lat: 38.9518, lng: -94.7402, type: 'Concrete', status: 'On hold', value: 78500, notes: 'On hold until the tenant moves out of bays 4 to 7.',
    budget: B(60400, 21900, 24700, 6300, 3600, 1900, 540, { cy: 118 }), site: { contact: 'Operations', phone: '(913) 555-0242', gate: '', notes: '' }, phases: [PH('Concrete flatwork', 'Replace 4 dock pads', 'concrete', '', '', 'Planned', { qty: 4800, unit: 'SF' })] });
  J({ id: 'k7', number: 'J-1012', name: 'Kline strip mall site work', customerId: 'hc6', address: 'Blue Springs, MO', lat: 39.0275, lng: -94.2514, type: 'Excavation', crewId: 'excavation', value: 64200, notes: 'Waiting on the final grading plan.',
    budget: B(51600, 17900, 9800, 13400, 8100, 1300, 420, { baseTons: 310, truckHrs: 80 }), site: {}, phases: [PH('Excavation & grading', 'Mass grading', 'excavation', '', '', 'Planned', { qty: 2900, unit: 'CY' }), PH('Base', 'Building pad & lot base', 'excavation', '', '', 'Planned')] });
  J({ id: 'k8', number: 'J-1013', name: 'Parker driveway', customerId: 'hc8', address: 'Lee\'s Summit, MO', lat: 38.9281, lng: -94.3602, type: 'Concrete', crewId: 'flatwork', value: 14200, notes: 'Broom finish. Homeowner wants the walk poured at the same time.',
    budget: B(10400, 4300, 3900, 900, 800, 0, 104, { cy: 17 }), site: { contact: 'Homeowner', phone: '(816) 555-0238', gate: '', notes: 'Dog in the back yard.' }, locate: { state: 'MO', ticket: '26104526', called: W(-1) },
    phases: [PH('Concrete flatwork', 'Remove & pour driveway', 'flatwork', W(6), W(8), 'Planned', { qty: 1150, unit: 'SF', notifiedOn: d(-1), order: O('concrete', 'Sample Ready Mix', '4000 psi, air entrained', 17, 'Placed') })] });
  J({ id: 'k9', number: 'J-0999', name: 'First Street Church lot overlay', customerId: 'hc5', address: 'Oak Grove, MO', lat: 39.0062, lng: -94.1301, type: 'Asphalt', crewId: 'asphalt', status: 'Complete', value: 47800, pct: 100, completed: W(-15), budget: { total: 36900 }, finalCost: 37650, site: { contact: 'Facilities committee', phone: '(816) 555-0235' }, locate: { state: 'MO', ticket: '26102290', called: W(-24) },
    phases: [PH('Asphalt paving', 'Overlay main lot', 'asphalt', W(-17), W(-15), 'Done')], punch: [{ id: 'kx1', text: 'Low spot by the north drain', who: 'sp0', status: 'Open', added: d(-12) }, { id: 'kx2', text: 'Sweep loose rock off the sidewalk', who: 'sp3', status: 'Fixed', added: d(-12) }, { id: 'kx3', text: 'Reset one wheel stop', who: 'sp8', status: 'Verified', added: d(-12) }] });
  J({ id: 'k10', number: 'J-0997', name: 'Tri-County Storage gate entrance', customerId: 'hc0', address: 'Grain Valley, MO', lat: 39.0201, lng: -94.2089, type: 'Concrete', crewId: 'concrete', status: 'Complete', value: 22300, pct: 100, completed: W(-20), budget: { total: 16900 }, finalCost: 16150, site: { contact: 'Site manager', phone: '(816) 555-0230' },
    phases: [PH('Concrete flatwork', 'Pour gate entrance', 'concrete', W(-22), W(-20), 'Done')], closeout: { walkthroughOn: W(-19), walkthroughBy: 'Site manager', waivers: true, warrantyLetter: true, photos: true } });
  J({ id: 'k11', number: 'J-1000', name: 'Nguyen walk & patio', customerId: 'hc9', address: 'Liberty, MO', lat: 39.2433, lng: -94.4262, type: 'Concrete', crewId: 'flatwork', status: 'Complete', value: 8900, pct: 100, completed: W(-6), budget: { total: 6700 }, finalCost: 6420, site: { contact: 'Homeowner', phone: '(816) 555-0239' },
    phases: [PH('Concrete flatwork', 'Pour walk & patio', 'flatwork', W(-8), W(-6), 'Done')], closeout: { walkthroughOn: W(-5), walkthroughBy: 'Homeowner', warrantyLetter: true } });

  /* ------------------------------------------------ invoices and bills for those jobs */
  const I = (n, jobId, day, amount, paid, desc, cat, due = 30) => out.invoices.push({ id: 'ki' + n, number: 'INV-21' + String(n).padStart(2, '0'), jobId, customerId: out.jobs.find(j => j.id === jobId).customerId, issued: d(day), due: d(day + due), lines: [{ desc, qty: 1, unit: 'LS', price: amount, cat }], amount, paid, payments: paid ? [{ date: d(Math.min(-1, day + 14)), amount: paid, method: 'Check' }] : [], notes: '', ...X });
  I(1, 'k2', -17, 37200, 37200, 'Mobilization & grading, 20%', 'Excavation'); I(2, 'k2', -4, 46500, 0, 'Progress billing, 25%', 'Asphalt'); I(3, 'k1', -3, 18300, 0, 'Progress billing, 35%', 'Concrete');
  I(4, 'k9', -20, 28700, 28700, 'Progress billing, 60%', 'Asphalt'); I(5, 'k10', -26, 22300, 0, 'Contract price', 'Concrete'); I(6, 'k8', -2, 7100, 0, 'Deposit, 50%', 'Concrete', 10);
  const BL = (n, jobId, vendor, costType, day, amount, o = {}) => out.bills.push({ id: 'kb' + n, vendor, ref: String(20500 + n * 37), kind: 'Job', category: '', jobId, costType, date: d(day), due: d(day + 30), amount, paid: 0, paidOn: '', notes: '', ...X, ...o });
  const paid = (amount, day) => ({ paid: amount, paidOn: d(day) });
  BL(1, 'k2', 'Sample Quarry', 'Material', -3, 22900); BL(2, 'k2', 'Sample Trucking LLC', 'Trucking', -4, 11600, { due: d(5) }); BL(3, 'k2', 'Sample Soil Testing', 'Subcontract', -7, 2300); BL(4, 'k2', 'Sample Landfill', 'Other', -8, 3900, paid(3900, -2));
  BL(5, 'k1', 'Sample Ready Mix', 'Material', -1, 6350); BL(6, 'k1', 'Sample Saw Cutting', 'Subcontract', -3, 1180, { due: d(12) }); BL(7, 'k1', 'Sample Trucking LLC', 'Trucking', -2, 940);
  out.bills.push({ id: 'kb20', vendor: 'Sample Safety Supply', ref: '88120', kind: 'Overhead', category: 'Tools & supplies', jobId: '', costType: '', date: d(-6), due: d(9), amount: 1260, paid: 0, paidOn: '', notes: 'Winter gloves, vests and hard hats.', ...X }, { id: 'kb21', vendor: 'Sample CPA Group', ref: '1140', kind: 'Overhead', category: 'Professional fees', jobId: '', costType: '', date: d(-9), due: d(6), amount: 1450, paid: 0, paidOn: '', notes: '', ...X });

  /* ------------------------------------------------ hours: the new people work beside the first crews */
  const like = (from, to, fix = x => x) => hist.time.concat(base.time).filter(x => x.staffId === from && x.end).forEach(x => out.time.push(fix({ ...x, id: `kt${to}${x.id}`, staffId: to })));
  const sinceW = W(-9), truck = x => x.date >= sinceW ? { ...x, jobId: 'k2', costCode: x.date >= W(-4) ? 'Base & compaction' : 'Excavation & grading' } : x;
  like('sp0', 'sp8'); like('sp0', 'sp9', x => ({ ...x, costCode: 'Trucking' }));
  const T = (staffId, jobId, code, day, h, status) => out.time.push({ id: `kw${staffId}${day}`, staffId, jobId, costCode: code, date: day, start: at(day, 7), end: at(day, 7 + Math.floor(h + .5), h % 1 ? 0 : 30), breakMin: 30, hours: h, status, source: 'crew', notes: '', ...X });
  const stat = day => day < wk ? 'approved' : 'submitted';
  hist.time.filter(x => x.staffId === 'sp4' && x.end && x.date < W(-3)).forEach(x => ['sp10', 'sp11', 'sp12'].forEach(s => out.time.push({ ...x, id: `kt${s}${x.id}`, staffId: s })));
  for (let n = -3; n < 0; n++) ['sp10', 'sp11', 'sp12'].forEach(s => T(s, 'k1', n < -1 ? 'Excavation & grading' : 'Concrete flatwork', W(n), 9, stat(W(n))));
  hist.time.filter(x => x.staffId === 'sp7' && x.end && x.date < sinceW).forEach(x => ['sp13', 'sp14'].forEach(s => out.time.push({ ...x, id: `kt${s}${x.id}`, staffId: s })));
  for (let n = -9; n < 0; n++) ['sp13', 'sp14'].forEach(s => { const y = truck({ date: W(n) }); T(s, 'k2', y.costCode, W(n), 9.5, stat(W(n))); });
  for (let n = -34; n < 0; n++) T('sp15', '', 'Equipment repair', W(n), 8, stat(W(n)));
  const open = (s, jobId, code, min, o = {}) => { const r = { id: 'kn' + s, staffId: s, jobId, costCode: code, date: t, start: ago(min), end: '', breakMin: 0, hours: 0, status: 'open', source: 'crew', notes: '', ...X, ...o }; out.time.push(r); return r; };
  const near = (p, k) => [p[0] + Math.sin(k * 2.4) * .0007, p[1] + Math.cos(k * 1.7) * .0008];
  const track = (r, p, k, last = 3) => out.tracks.push({ id: r.id, staffId: r.staffId, jobId: r.jobId, date: t, pts: [150, 110, 75, 40, last].map((m, q) => { const [lat, lng] = near(p, k + q); return { lat: +lat.toFixed(5), lng: +lng.toFixed(5), at: ago(m), acc: 12 }; }), ...X });
  const J1 = [38.9478, -94.4025], K1 = [38.9983, -94.5316], K2 = [39.1318, -94.4892];
  track(open('sp8', 'j1', 'Asphalt paving', 192), J1, 1, 4); track(open('sp9', 'j1', 'Trucking', 188), J1, 3, 2);
  track(open('sp10', 'k1', 'Concrete flatwork', 176), K1, 2, 2); track(open('sp11', 'k1', 'Concrete flatwork', 174), K1, 5, 6); track(open('sp12', 'k1', 'Concrete flatwork', 170, { breakStart: ago(11) }), K1, 7, 12);
  track(open('sp13', 'k2', 'Base & compaction', 205), K2, 1, 1); track(open('sp14', 'k2', 'Trucking', 201), K2, 4, 5); open('sp15', '', 'Equipment repair', 160);

  /* ------------------------------------------------ daily reports */
  const G = (id, jobId, day, crewId, foremanId, signedBy, o) => out.logs.push({ id, date: day, jobId, crewId, foremanId, signedBy, weather: 'Clear, 44°F', crewCount: 3, manHours: 27, hmaTons: 0, baseTons: 0, concreteCY: 0, truckHours: 0, qtyDone: 0, qtyUnit: 'SF', qtyDesc: '', equipment: [], injury: false, delay: false, visitor: false, extraWork: false, notes: '', ...X, ...o });
  G('kg1', 'k1', W(-3), 'flatwork', 'sp10', 'Andre Brooks', { qtyDone: 1900, qtyDesc: 'Old walk removed', truckHours: 5 }); G('kg2', 'k1', W(-2), 'flatwork', 'sp10', 'Andre Brooks', { qtyDone: 1500, qtyDesc: 'Old walk removed', baseTons: 24, truckHours: 4 });
  G('kg3', 'k1', W(-1), 'flatwork', 'sp10', 'Andre Brooks', { qtyDone: 1100, qtyDesc: 'Walk poured', concreteCY: 15, visitor: true, notes: 'Property manager walked the first section and liked the finish.' });
  for (let n = -9; n < -1; n++) G('kh' + -n, 'k2', W(n), 'excavation', 'sp13', 'Carl Jensen', n < -4 ? { qtyUnit: 'CY', qtyDone: 260 + (n * 37 % 60), qtyDesc: 'Cut and hauled', truckHours: 9, manHours: 19, crewCount: 2, delay: n === -7, notes: n === -7 ? 'Soft spot by dock 6. Stopped two hours for the soils tech.' : '' } : { qtyUnit: 'SY', qtyDone: 1150, qtyDesc: 'Base placed', baseTons: 235, truckHours: 10, manHours: 19, crewCount: 2 });

  /* ------------------------------------------------ leads and estimates */
  const Ld = (n, day, name, company, phone, service, propertyType, address, source, who, status, o = {}) => out.leads.push({ id: 'kl' + n, created: d(day), contactedOn: status === 'New' ? '' : d(Math.min(0, day + 1)), name, company, phone, email: '', service, propertyType, address, timeline: ['Within 30 days', '1–3 months', 'As soon as possible', '3+ months'][n % 4], source, assignedTo: who, siteVisit: '', status, notes: '', ...X, ...o });
  Ld(1, 0, 'Erin Walsh', 'Sunrise Learning Center', '(816) 555-0401', 'Asphalt Patch Repair', 'Commercial', 'Raytown, MO', 'Website form', '', 'New', { notes: 'Two potholes by the drop-off lane.' });
  Ld(2, -1, 'Greg Tatum', '', '(816) 555-0402', 'Residential Asphalt', 'Residential', 'Blue Springs, MO', 'Google', 'Pat Rivera', 'New', { notes: 'Gravel drive, about 300 ft. Wants it paved in spring.' });
  Ld(3, -1, 'Property manager', 'Walnut Creek Townhomes', '(816) 555-0403', 'Concrete Repair & Replacement', 'HOA / Multifamily', 'Liberty, MO', 'Phone call', 'Daniel Cushman', 'New', { notes: 'Trip hazards on 14 walk panels.' });
  Ld(4, -3, 'Tasha Reed', 'Reed Family Dentistry', '(816) 555-0404', 'Commercial Asphalt', 'Commercial', 'Lee\'s Summit, MO', 'Referral', 'Wendell Gourley', 'Contacted');
  Ld(5, -4, 'Omar Haddad', '', '(913) 555-0405', 'Residential Concrete', 'Residential', 'Overland Park, KS', 'Website form', 'Sam Cole', 'Contacted', { notes: 'Stamped patio, about 400 SF.' });
  Ld(6, -5, 'Maintenance lead', 'Northgate Tool & Die', '(816) 555-0406', 'Commercial Concrete', 'Industrial / Warehouse', 'Riverside, MO', 'Bid invitation', 'Daniel Cushman', 'Contacted', { notes: 'New slab for a press. Needs a flatness spec.' });
  Ld(7, -6, 'Beth Olson', 'Olson Veterinary', '(816) 555-0407', 'Asphalt Mill & Overlay', 'Commercial', 'Grain Valley, MO', 'Repeat customer', 'Wendell Gourley', 'Site visit', { siteVisit: W(1) });
  Ld(8, -7, 'Facilities', 'Harvest Grocery', '(816) 555-0408', 'Asphalt Patch Repair', 'Commercial', 'Independence, MO', 'Marketing outreach', 'Pat Rivera', 'Site visit', { siteVisit: W(3), campaignId: 'cp1' });
  Ld(9, -9, 'Jim Farrell', '', '(816) 555-0409', 'Residential Concrete', 'Residential', 'Oak Grove, MO', 'Google', 'Sam Cole', 'Site visit', { siteVisit: W(2), campaignId: 'cp3' });
  Ld(10, -13, 'Property manager', 'Stonebridge Apartments', '(816) 555-0233', 'Asphalt Mill & Overlay', 'HOA / Multifamily', 'Independence, MO', 'Repeat customer', 'Daniel Cushman', 'Proposal sent', { siteVisit: d(-11), notes: 'Phase 2, buildings 7 to 12.' });
  Ld(11, -16, 'Leasing office', 'Grandview Retail Center', '(816) 555-0232', 'Commercial Concrete', 'Commercial', 'Kansas City, MO', 'Repeat customer', 'Wendell Gourley', 'Proposal sent', { siteVisit: d(-14) });
  Ld(12, -10, 'Maria Reyes', '', '(816) 555-0243', 'Residential Asphalt', 'Residential', 'Lee\'s Summit, MO', 'Referral', 'Sam Cole', 'Proposal sent', { siteVisit: d(-8) });
  Ld(13, -22, 'Operations', 'Osage Distribution', '(913) 555-0242', 'Asphalt Patch Repair', 'Industrial / Warehouse', 'Lenexa, KS', 'Phone call', 'Pat Rivera', 'Proposal sent', { siteVisit: d(-19) });
  [['k1', 'hc2', 'Commercial Concrete', 'Repeat customer', 'Sam Cole', 52400, -38], ['k2', 'hc4', 'Commercial Asphalt', 'Bid invitation', 'Pat Rivera', 186000, -61], ['k3', 'hc3', 'Asphalt Mill & Overlay', 'Referral', 'Pat Rivera', 148500, -47], ['k4', 'hc10', 'Commercial Concrete', 'Bid invitation', 'Sam Cole', 96800, -52], ['k5', 'hc11', 'Commercial Asphalt', 'Bid invitation', 'Pat Rivera', 121500, -44], ['k6', 'hc12', 'Commercial Concrete', 'Phone call', 'Sam Cole', 78500, -58], ['k7', 'hc6', 'Excavation, Site Prep & Drainage', 'Repeat customer', 'Pat Rivera', 64200, -29], ['k8', 'hc8', 'Residential Concrete', 'Website form', 'Sam Cole', 14200, -24]].forEach(([job, cust, service, source, who, value, day], i) => {
    const c = hist.customers.find(x => x.id === cust); Ld(30 + i, day, c.contact, c.type === 'Residential' ? '' : c.name, c.phone, service, c.type, c.address, source, who, 'Won', { siteVisit: d(day + 4), closedOn: d(day + 15), jobId: job, value });
  });

  const L = (assemblyId, qty, o = {}) => ({ id: uid(), kind: 'assembly', assemblyId, qty, section: 'base', ...o }), it = (itemId, qty) => ({ id: uid(), kind: 'item', itemId, qty, section: 'base' });
  const E = (n, title, customerId, address, estimator, day, status, lines, o = {}) => out.estimates.push({ id: 'ke' + n, number: 'E-10' + String(6 + n).padStart(2, '0'), title, customerId, address, estimator, date: d(day), status, ...(status === 'Draft' ? {} : { sentOn: d(day), validUntil: d(day + 30) }), haulMin: 25, sections: [{ id: 'base', name: 'Base scope', type: 'base' }], lines, notes: '', ...X, ...o });
  E(1, 'Apartments mill & overlay, phase 2', 'hc3', 'Independence, MO', 'Daniel Cushman', -5, 'Sent', [L('a-overlay', 5400), it('mob', 1), it('traffic', 3)], { leadId: 'kl10', haulMin: 20 });
  E(2, 'Delivery lane in heavy-duty concrete', 'hc2', 'Kansas City, MO', 'Wendell Gourley', -9, 'Sent', [L('x-remove', 2600), L('c-heavy', 2600), it('mob', 1)], { leadId: 'kl11' });
  E(3, 'Asphalt driveway', 'hc13', 'Lee\'s Summit, MO', 'Sam Cole', -4, 'Sent', [L('a-drive', 260), it('mob', 1)], { leadId: 'kl12' });
  E(4, 'Yard patching', 'hc12', 'Lenexa, KS', 'Pat Rivera', -14, 'Sent', [L('a-patch', 3400), it('mob', 1), it('traffic', 1)], { leadId: 'kl13' });
  E(5, 'New overflow lot', 'hc7', 'Blue Springs, MO', 'Pat Rivera', -33, 'Declined', [L('x-excav', 420), L('a-newlot', 1500), it('mob', 1)]);
  E(6, 'Church walk & two ramps', 'hc5', 'Oak Grove, MO', 'Wendell Gourley', -1, 'Draft', [L('x-remove', 900), L('c-walk', 900), L('c-ramp', 2), it('mob', 1)]);
  E(7, 'Storage lot, new asphalt', 'hc0', 'Grain Valley, MO', 'Daniel Cushman', 0, 'Draft', [L('x-grade', 2200), L('a-newlot', 2200), it('mob', 1)]);

  /* ------------------------------------------------ time off, safety, equipment, documents, prospects */
  const Off = (n, staffId, type, a, b, days, status, note = '') => out.timeoff.push({ id: 'kf' + n, staffId, type, from: a, to: b, days, status, note, requested: d(-4), ...X });
  Off(1, 'sp9', 'Vacation', W(15), W(17), 3, 'Approved'); Off(2, 'sp11', 'Personal', W(10), W(10), 1, 'Approved'); Off(3, 'sp16', 'Vacation', W(6), W(8), 3, 'Requested', 'Out of town.'); Off(4, 'sp13', 'Vacation', d(-120), d(-114), 5, 'Approved'); Off(5, 'sp15', 'Sick', W(-12), W(-12), 1, 'Approved'); Off(6, 'sp2', 'Vacation', d(-150), d(-146), 5, 'Approved');
  const Inc = (n, kind, date, jobId, title, who, o = {}) => out.incidents.push({ id: 'kz' + n, kind, date, jobId, title, who, details: '', closed: true, ...X, ...o });
  Inc(1, 'Toolbox talk', t, 'k2', 'Working around loaded trucks', ['sp13', 'sp14']); Inc(2, 'Toolbox talk', W(-2), 'k1', 'Silica dust and wet cutting', ['sp10', 'sp11', 'sp12']); Inc(3, 'Site inspection', W(-4), 'k2', 'Weekly yard walk', ['sp13'], { details: 'Two cones missing at the south gate. Replaced.' });
  Inc(4, 'Injury', d(-137), hist.jobs[0].id, 'Cut finger, first aid only', ['sp12'], { details: 'Cleaned and bandaged on site. Back to work the same day.', action: 'Cut-resistant gloves for form stripping' }); Inc(5, 'Equipment check', W(-1), '', 'Skid steer backup alarm not working', ['sp15'], { closed: false, action: 'Replace the alarm before it goes back out', followUp: d(1) });
  [['P-2', 'Commercial paver, 8 ft', 'Paver', 'asphalt', 1120, 75, 1250, 'Available'], ['R-1', 'Pneumatic roller', 'Roller', 'asphalt', 2205, 52, 2300, 'In use'], ['EX-2', 'Excavator, 20 ton', 'Excavator', 'excavation', 3380, 28, 3500, 'In use'], ['DZ-1', 'Dozer with GPS blade', 'Dozer', 'excavation', 2940, 66, 3100, 'In use'], ['SS-2', 'Skid steer', 'Skid steer', 'flatwork', 1765, 41, 1800, 'In use', 'Backup alarm on order.'], ['LS-1', 'Laser screed', 'Concrete', 'concrete', 610, 90, 750, 'Available'], ['T-14', 'Tandem dump truck', 'Dump truck', 'excavation', 0, 33, 0, 'In use'], ['TK-1', 'Tack distributor', 'Truck', 'asphalt', 940, 18, 1000, 'In use'], ['WT-1', 'Water truck', 'Truck', '', 1310, 71, 1500, 'Available']].forEach(([unit, name, type, crewId, hours, due, serviceHours, status, notes = ''], i) => out.equipment.push({ id: 'kq' + i, unit, name, type, crewId, hours, serviceDue: d(due), serviceHours, status, notes, ...X }));
  [['Umbrella liability', 'Insurance', 'Insurance agent', 220], ['Performance & payment bond line', 'Bond', 'Bonding agent', 160], ['DOT registration', 'License', 'State', 118], ['Contractor license, Kansas side', 'License', 'County', 34], ['OSHA 300A summary posted', 'Safety', 'Office', 100]].forEach(([name, kind, issuer, n], i) => out.docs.push({ id: 'kd' + i, name, kind, issuer, number: '', expires: d(n), notes: '', ...X }));
  [['Blue River Business Park', 'Office / office park', 'Kansas City', 38.9462, -94.5601, 'Property manager', 'Contacted', 'Asphalt Mill & Overlay', 60000], ['Sunset Ridge Elementary', 'School / education', 'Lee\'s Summit', 38.8931, -94.3519, 'Facilities', 'Not contacted', 'Concrete Repair & Replacement', ''], ['Heritage Village HOA', 'HOA / apartments', 'Liberty', 39.2362, -94.4388, 'Board president', 'Interested', 'Commercial Asphalt', 54000], ['Metro Tire & Lube', 'Auto dealer / service', 'Independence', 39.0713, -94.4431, 'Owner', 'Not contacted', 'Asphalt Patch Repair', ''], ['Five Oaks Shopping Center', 'Retail / shopping center', 'Blue Springs', 39.0329, -94.2838, 'Leasing office', 'Contacted', 'Commercial Asphalt', 72000], ['Trailside RV & Storage', 'Self storage', 'Oak Grove', 39.0121, -94.1405, 'Owner', 'Not contacted', 'Commercial Asphalt', '']].forEach(([company, businessType, city, lat, lng, contactName, status, interest, estValue], i) => out.prospects.push({ id: 'kr' + i, company, businessType, website: '', address: '', city, state: 'MO', zip: '', lat, lng, contactName, contactTitle: '', phone: `(816) 555-04${20 + i}`, email: '', status, interest, estValue, source: ['Drive-by', 'Google Maps', 'Referral'][i % 3], nextFollowUp: status === 'Not contacted' ? '' : d(3 + i), lastContact: status === 'Not contacted' ? '' : d(-4 - i), notes: '', activity: [], created: d(-18), leadId: '', ...X }));
  return out;
}
