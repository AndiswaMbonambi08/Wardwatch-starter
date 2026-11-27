// The seed data. Every restart of the fake API starts from this again.

export const PASSWORD = 'WardWatch-2026!'

export const wards = {
  58: { id: 58, name: 'Ward 58 · Diepkloof' },
  12: { id: 12, name: 'Ward 12 · Mamelodi East' },
}

export const users = [
  { id: 'u-officer', email: 'officer@wardwatch.test', name: 'Thabo Mokoena', role: 'officer', wardId: 58 },
  { id: 'u-lerato', email: 'lerato@wardwatch.test', name: 'Lerato Dube', role: 'resident', wardId: 58 },
  { id: 'u-bongani', email: 'bongani@wardwatch.test', name: 'Bongani Khumalo', role: 'resident', wardId: 58 },
  { id: 'u-naledi', email: 'naledi@wardwatch.test', name: 'Naledi Mahlangu', role: 'resident', wardId: 12 },
]

// The same for everyone, and it changes about once a year.
export const faultTypes = [
  { id: 'pothole', name: 'Pothole', description: 'A hole or crack in a road or pavement.' },
  { id: 'streetlight', name: 'Streetlight out', description: 'A streetlight that is off, flickering or on all day.' },
  { id: 'water-leak', name: 'Water leak', description: 'A burst pipe, a leaking meter or water running in the street.' },
  { id: 'sewage', name: 'Sewage spill', description: 'A blocked or overflowing drain or manhole.' },
  { id: 'dumping', name: 'Illegal dumping', description: 'Rubbish or rubble dumped on public land.' },
  { id: 'power', name: 'Power outage', description: 'No electricity outside load-shedding hours.' },
]

const ward58Streets = [
  'Ngwenya St, Zone 1', 'Mphahlele St, Zone 2', 'Moema St, Zone 3', 'Khumalo St, Zone 4',
  'Mabaso St, Zone 5', 'Tshabalala St, Zone 6', 'Diepkloof Square', 'Chris Hani Rd at Immink Dr',
]
const ward12Streets = ['Hinterland Ave, Extension 5', 'Tsamaya Rd at Stormvoël Rd', 'Mamelodi East Library']

const descriptions = {
  pothole: 'Deep pothole in the left lane. Two cars have burst tyres this week.',
  streetlight: 'The streetlight outside number 14 has been off for a week. The corner is very dark.',
  'water-leak': 'Clean water running down the street from a burst pipe near the corner.',
  sewage: 'The manhole is overflowing onto the pavement and the smell is bad.',
  dumping: 'Builders’ rubble and black bags dumped on the open field.',
}

// [type, status, reporter] for each fault, newest first. Nobody has reported
// a power outage: that filter is the empty state.
const ward58Plan = [
  ['pothole', 'open', 'u-lerato'], ['streetlight', 'open', 'u-bongani'], ['water-leak', 'in_progress', 'u-lerato'],
  ['dumping', 'open', null], ['sewage', 'in_progress', 'u-bongani'], ['pothole', 'fixed', 'u-lerato'],
  ['streetlight', 'open', null], ['water-leak', 'fixed', 'u-bongani'], ['pothole', 'in_progress', null],
  ['dumping', 'fixed', 'u-lerato'], ['sewage', 'open', 'u-bongani'], ['streetlight', 'fixed', null],
  ['pothole', 'open', 'u-bongani'], ['water-leak', 'open', 'u-lerato'], ['dumping', 'in_progress', null],
  ['streetlight', 'in_progress', 'u-bongani'], ['sewage', 'fixed', null], ['pothole', 'fixed', 'u-bongani'],
  ['water-leak', 'open', null], ['dumping', 'open', 'u-lerato'], ['streetlight', 'open', 'u-bongani'],
  ['pothole', 'open', null], ['sewage', 'in_progress', 'u-bongani'],
]
const ward12Plan = [
  ['pothole', 'open', 'u-naledi'], ['water-leak', 'in_progress', 'u-naledi'],
  ['streetlight', 'open', 'u-naledi'], ['dumping', 'fixed', 'u-naledi'],
]

const HOUR = 60 * 60 * 1000

function build(plan, wardId, streets, firstNumber, now, officerName) {
  return plan.map(([typeId, status, reporterId], index) => {
    const reportedAt = new Date(now - (index * 17 + 3) * HOUR)
    const reporter = users.find((u) => u.id === reporterId)
    const updates = [{ at: reportedAt.toISOString(), status: 'open', note: 'Reported.', by: reporter?.name ?? 'A resident' }]
    if (status !== 'open') {
      updates.push({ at: new Date(reportedAt.getTime() + 9 * HOUR).toISOString(), status: 'in_progress', note: 'A team has been sent.', by: officerName })
    }
    if (status === 'fixed') {
      updates.push({ at: new Date(reportedAt.getTime() + 30 * HOUR).toISOString(), status: 'fixed', note: 'Repaired and checked.', by: officerName })
    }
    return {
      id: `F-${firstNumber + plan.length - index}`,
      typeId,
      wardId,
      location: streets[index % streets.length],
      description: descriptions[typeId],
      status,
      reportedAt: reportedAt.toISOString(),
      updatedAt: updates.at(-1).at,
      reporterId: reporter?.id ?? null,
      reporterName: reporter?.name ?? 'A resident',
      updates,
    }
  })
}

export function seedFaults(now = Date.now()) {
  return [
    ...build(ward58Plan, 58, ward58Streets, 1000, now, 'Thabo Mokoena'),
    ...build(ward12Plan, 12, ward12Streets, 2000, now, 'Ward 12 office'),
  ]
}
