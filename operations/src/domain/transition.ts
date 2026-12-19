import { simulatedMembership } from '../integrations/synthetic'
import {
  actors,
  blockers,
  command,
  requireRule as check,
  offset,
  State,
  Ticket,
  removalConfirmed,
} from './work'
export function apply(s: State, raw: unknown, now = Date.now()) {
  const { action: a, ticket, tag, note, person, owner, priority, due, role } = command.parse(raw)
  const actor = actors[s.role],
    previous = s.role
  let t = s.tickets.find((x) => x.id === ticket),
    redirect = ''
  const p = s.people.find((x) => x.id === (['Leave', 'Support'].includes(a) ? person : t?.person)),
    d = s.devices.find((x) => x.tag === tag)
  const own = s.custody.filter((x) => x.employee === p?.id && !x.ended),
    c = own.find((x) => x.tag === tag)
  const at = new Date(now).toISOString()
  let detail = ['Return', 'Reject', 'Request', 'Comment', 'Resolve'].includes(a) ? note : ''
  const newStarter = () => {
    check(s.people.length < 60, 'WORKSPACE_FULL')
    const n = s.people.length - 20
    const id = 'P' + (101 + s.people.length)
    const first = ['Ruby', 'Max', 'Olivia', 'Oscar', 'Hannah', 'Conor', 'Sophia', 'Alex'][n % 8]
    const last = ['Lin', 'Bailey', 'Tan', 'Lee', 'Morgan'][Math.floor(n / 8)]
    s.people.push({
      id,
      name: first + ' ' + last,
      job: 'Designer',
      manager: 'Sam Park',
      status: 'Starting',
    })
    return id
  }
  const nextTicket = (props: Partial<Ticket>) => {
    check(s.tickets.length < 150, 'WORKSPACE_FULL')
    t = {
      id: 'DF-' + (Math.max(...s.tickets.map((x) => Number(x.id.slice(3)))) + 1),
      person: props.person || t!.person,
      kind: 'Onboarding',
      status: 'Open',
      title: 'New starter',
      priority: 'Normal',
      owner: 'Jordan Lee',
      due: offset(now, 4),
      ...props,
    }
    s.tickets.unshift(t)
    redirect = '/requests/' + t.id
  }
  if (a === 'Role') {
    check(role)
    s.role = role
    detail = actors[role]
  } else if (a === 'Dismiss') s.tour = false
  else {
    const decision = a === 'Approve' || a === 'Reject'
    check(
      decision
        ? s.role === 'Manager' && p?.manager === actor && p.name !== actor
        : s.role === 'Technician',
      'FORBIDDEN',
    )
    if (a === 'Hire' || a === 'Support' || a === 'Leave') {
      check(due, 'DATE_REQUIRED')
      if (a === 'Hire') nextTicket({ person: newStarter(), due })
      else if (a === 'Support') {
        check(p && note && note.length <= 90 && priority, 'SUMMARY_REQUIRED')
        nextTicket({ kind: 'Support', title: note, person: p.id, due, priority })
      } else {
        check(
          p &&
            p.status === 'Active' &&
            !s.tickets.some(
              (x) => x.person === p.id && x.kind === 'Onboarding' && x.status !== 'Cancelled',
            ),
          'USE_LINKED_REQUEST',
        )
        p.status = 'Leaving'
        nextTicket({ kind: 'Offboarding', person: p.id, title: 'Staff departure', due })
      }
      detail = t!.title + ' · Due ' + due
    } else if (a === 'Pass' || a === 'Repair') {
      t = undefined
      check(d && (d.state === 'Inspection' || (a === 'Pass' && d.state === 'Repair')))
      d.state = a === 'Pass' ? 'Available' : 'Repair'
      detail = d.state
    } else {
      check(t && p)
      check(!t.withdrawn || ['Cancel', 'Comment', 'Escalate', 'Update'].includes(a), 'WITHDRAWN')
      const on = t.kind === 'Onboarding',
        off = t.kind === 'Offboarding'
      check(
        (a === 'Depart' && on && t.status === 'Ready') ||
          (a === 'Replay' &&
            ((off && t.status === 'Closed') || (on && t.status === 'Cancelled'))) ||
          (['Open', 'Escalated'].includes(t.status) && !['Depart', 'Replay'].includes(a)),
      )
      switch (a) {
        case 'Reserve':
          check(on && d?.state === 'Available' && !own.length, 'ASSET_UNAVAILABLE')
          d.state = 'Reserved'
          s.custody.push({
            id: crypto.randomUUID(),
            employee: p.id,
            tag,
            reserved: at,
            issued: null,
            ended: null,
            condition: null,
          })
          break
        case 'Issue':
          check(on && d?.state === 'Reserved' && c && !c.issued)
          d.state = 'Issued'
          c.issued = at
          break
        case 'Cancel':
          check(on && !own.some((x) => x.issued) && !t.account && !t.access)
          for (const x of own) {
            x.ended = at
            x.condition = 'Released'
            s.devices.find((y) => y.tag === x.tag)!.state = 'Available'
            detail = x.tag + ' released'
          }
          p.status = t.status = 'Cancelled'
          break
        case 'Account':
          check(on && !t.account)
          t.account = true
          break
        case 'Request':
          check(
            on && t.account && (!t.access || t.access === 'Rejected') && note,
            'REASON_REQUIRED',
          )
          t.reason = note
          t.access = 'Requested'
          break
        case 'Approve':
        case 'Reject':
          check(on && t.access === 'Requested')
          if (a === 'Reject') check(note, 'REASON_REQUIRED')
          else t.approvedBy = actor
          t.access = a === 'Approve' ? 'Approved' : 'Rejected'
          break
        case 'Provision':
          check(on && t.access === 'Approved', 'APPROVAL_REQUIRED')
          t.access = 'Provisioned'
          t.observed = 'Pending'
          break
        case 'Observe':
          check(on && t.access === 'Provisioned')
          t.observed = simulatedMembership(t)
          check(t.observed === 'Confirmed', 'OBSERVATION_STALE')
          t.access = 'Observed'
          break
        case 'Ready':
          check(on && !blockers(t, s.custody).length, 'TASKS_OPEN')
          p.status = 'Active'
          t.status = 'Ready'
          t.resolution = 'Account, direct membership and handover verified'
          break
        case 'Depart': {
          const starter = t
          check(!starter.linked)
          p.status = 'Leaving'
          s.jump = true
          nextTicket({
            kind: 'Offboarding',
            title: 'Last day',
            linked: starter.id,
            due: offset(now, 180),
          })
          starter.linked = s.tickets[0].id
          detail = 'Simulated jump · 180 days later'
          break
        }
        case 'Block':
          check(off && !t.blocked)
          t.blocked = true
          break
        case 'Remove':
          check(off && !removalConfirmed(t))
          t.removed = true
          t.observed = simulatedMembership(t)
          break
        case 'Return':
          check(off && c?.issued && d?.state === 'Issued' && note, 'CONDITION_REQUIRED')
          c.ended = at
          c.condition = note
          d.state = 'Inspection'
          break
        case 'Close':
          check(off)
          check(!own.length, 'RETURN_OUTSTANDING')
          check(!blockers(t, s.custody).length, 'ACCESS_OUTSTANDING')
          p.status = 'Former'
          t.status = 'Closed'
          t.resolution = 'Sign-in blocked, selected membership removed and equipment recovered'
          break
        case 'Replay': {
          check(t.linked === s.featured || t.id === s.featured)
          nextTicket({ person: newStarter() })
          s.featured = s.tickets[0].id
          s.tour = true
          s.jump = false
          break
        }
        case 'Update':
          check(owner && priority && due)
          Object.assign(t, { owner, priority, due })
          detail = [owner, priority, due].join(' · ')
          break
        case 'Escalate':
          check(t.status === 'Open')
          t.status = 'Escalated'
          t.owner = 'Priya Shah'
          t.priority = 'Urgent'
          detail = 'Priya Shah · Urgent'
          break
        case 'Comment':
          check(note, 'NOTE_REQUIRED')
          break
        case 'Resolve':
          check(t.kind === 'Support' && note, 'SUMMARY_REQUIRED')
          t.status = 'Closed'
          t.resolution = note
          break
      }
    }
  }
  s.events.unshift({
    actor,
    role: previous,
    action: a,
    at,
    ticket: t?.id || '',
    tag: ['Reserve', 'Issue', 'Return', 'Pass', 'Repair'].includes(a)
      ? tag
      : (a === 'Cancel' ? own[0]?.tag : '') || '',
    person: t?.person || '',
    note: detail,
  })
  return redirect
}
