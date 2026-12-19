import test from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../src/domain/transition'
import { seed, day, offset, Input, blockers } from '../src/domain/work'
const ticket = 'DF-1042',
  tag = 'SB-LT-014'
test('technician, viewer, wrong manager, self, rejection, re-request and readiness', () => {
  const s = seed(),
    t = s.tickets[0],
    p = s.people[0]
  const run = (action: Input['action'], note = '') =>
    apply(s, { action, ticket, version: 0, note, tag })
  assert.throws(() => run('Ready'), /TASKS_OPEN/)
  assert.throws(
    () => apply(s, { action: 'Reserve', ticket, tag: 'SB-LT-021', version: 0 }),
    /ASSET_UNAVAILABLE/,
  )
  s.role = 'Viewer'
  assert.throws(() => run('Account'), /FORBIDDEN/)
  s.role = 'Technician'
  run('Reserve')
  run('Issue')
  run('Account')
  run('Request', 'Art files')
  assert.throws(() => run('Approve'), /FORBIDDEN/)
  s.role = 'Manager'
  p.manager = 'Grace Wong'
  assert.throws(() => run('Approve'), /FORBIDDEN/)
  p.manager = 'Sam Park'
  p.name = 'Sam Park'
  assert.throws(() => run('Approve'), /FORBIDDEN/)
  p.name = 'Ava Nguyen'
  run('Reject', 'No reason for write')
  s.role = 'Technician'
  assert.throws(() => run('Provision'), /APPROVAL_REQUIRED/)
  run('Request', 'Read only')
  s.role = 'Manager'
  run('Approve')
  s.role = 'Technician'
  assert.deepEqual(blockers(t, s.custody), ['Design Studio access'])
  run('Provision')
  assert.throws(() => run('Ready'))
  run('Observe')
  run('Ready')
  run('Depart')
  assert.equal(t.linked, 'DF-1043')
  assert.ok(s.events.find((e) => e.action === 'Reject' && e.note === 'No reason for write'))
})
test('multiple devices must all be received, lost is blocked, inspection gates reissue', () => {
  const s = seed(),
    ticket = 'DF-1037'
  const other = s.custody.find((x) => x.tag === 'SB-LT-015')!
  function run(action: string, tag = 'SB-LT-012') {
    apply(s, { action, tag, ticket, version: 0, note: 'Good' })
  }
  run('Return')
  assert.throws(() => run('Close'), /RETURN_OUTSTANDING/)
  run('Return', other.tag)
  run('Close')
  const reserve = () =>
    apply(s, { ticket: 'DF-1042', action: 'Reserve', tag: 'SB-LT-012', version: 0 })
  assert.throws(reserve, /ASSET_UNAVAILABLE/)
  run('Repair')
  assert.throws(reserve, /ASSET_UNAVAILABLE/)
  run('Pass')
  reserve()
  assert.throws(() =>
    apply(s, { action: 'Return', ticket: 'DF-1040', tag: 'SB-LT-011', note: 'good', version: 0 }),
  )
})
test('cancel releases and support needs a resolution', () => {
  const s = seed()
  apply(s, { ticket: 'DF-1039', action: 'Cancel', version: 0 })
  assert.equal(s.devices[12].state, 'Available')
  assert.throws(
    () => apply(s, { ticket: 'DF-1041', action: 'Resolve', version: 0 }),
    /SUMMARY_REQUIRED/,
  )
})
test('Sydney calendar across both DST boundaries and midnight', () => {
  assert.equal(day(Date.parse('2026-01-01T13:00:00Z')), '2026-01-02')
  assert.equal(day(Date.parse('2026-07-01T13:00:00Z')), '2026-07-01')
  assert.equal(offset(Date.parse('2026-10-03T14:30:00Z'), 1), '2026-10-05')
  assert.equal(offset(Date.parse('2026-04-04T13:30:00Z'), 1), '2026-04-06')
})

test('a transfer with an earlier return still needs a current laptop', () => {
  const s = seed()
  const t = s.tickets[0]
  t.account = true
  t.observed = 'Confirmed'
  const historical = s.custody.find((c) => c.ended)!
  historical.employee = t.person
  assert.deepEqual(blockers(t, s.custody), ['Laptop handover'])
  assert.throws(() => apply(s, { action: 'Ready', ticket, version: 0 }), /TASKS_OPEN/)
})

test('closure requires a confirmed removal observation as well as the action', () => {
  const s = seed()
  const t = s.tickets.find((t) => t.id === 'DF-1037')!
  for (const c of s.custody.filter((x) => x.employee === t.person))
    c.ended = new Date().toISOString()
  for (const status of ['Pending', 'Unknown', 'Stale', 'Failed']) {
    t.observed = status
    assert.throws(
      () => apply(s, { action: 'Close', ticket: t.id, version: 0 }),
      /ACCESS_OUTSTANDING/,
    )
  }
})
