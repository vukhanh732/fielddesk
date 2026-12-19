import { simulatedCompliance } from '../integrations/synthetic'
import { z } from 'zod'
export const day = (ms: number) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Australia/Sydney' }).format(ms)
export function offset(ms: number, n: number) {
  return new Date(Date.parse(day(ms)) + 86400000 * n).toISOString().slice(0, 10)
}
export const actors = { Technician: 'Jordan Lee', Manager: 'Sam Park', Viewer: 'Casey Ross' }
export type Role = keyof typeof actors
export const command = z.object({
  version: z.number().int(),
  person: z.string().max(20).optional(),
  action: z.enum([
    'Hire',
    'Support',
    'Leave',
    'Reserve',
    'Issue',
    'Account',
    'Request',
    'Approve',
    'Reject',
    'Provision',
    'Observe',
    'Ready',
    'Depart',
    'Block',
    'Remove',
    'Return',
    'Close',
    'Cancel',
    'Pass',
    'Repair',
    'Comment',
    'Escalate',
    'Update',
    'Resolve',
    'Role',
    'Replay',
    'Dismiss',
  ]),
  ticket: z.string().max(20).default(''),
  tag: z.string().max(20).default(''),
  note: z.string().trim().max(400).default(''),
  role: z.enum(['Manager', 'Technician', 'Viewer']).optional(),
  priority: z.enum(['Low', 'Normal', 'High', 'Urgent']).optional(),
  owner: z.enum(['Jordan Lee', 'Priya Shah']).optional(),
  due: z.iso.date().optional(),
})
export type Input = z.input<typeof command>
export type Ticket = {
  id: string
  person: string
  title: string
  withdrawn?: boolean
  kind: 'Onboarding' | 'Offboarding' | 'Support'
  status: string
  due: string
  priority: string
  owner: string
  account?: boolean
  access?: string
  reason?: string
  approvedBy?: string
  observed?: string
  blocked?: boolean
  removed?: boolean
  linked?: string
  resolution?: string
}
export type Custody = {
  id: string
  employee: string
  tag: string
  reserved: string
  issued: string | null
  ended: string | null
  condition: string | null
}
export type EventRow = {
  at: string
  actor: string
  role: string
  person: string
  ticket: string
  tag: string
  action: string
  note: string
}
export function seed(now = Date.now()) {
  const date = (n: number) => offset(now, n),
    monday = date(7 - ((new Date(day(now)).getUTCDay() + 6) % 7))
  const people =
    'Ava Nguyen,Sam Park,Leah Wilson,Noah Davis,Mia Chen,Oliver Hill,Isla Singh,Henry Tran,Amelia Martin,Leo Brown,Chloe Patel,Hugo Evans,Zoe Zhang,Aria King,Jack Murray,Lily Pham,Theo Smith,Ella Jones,Grace Wong,Finn Clark'
      .split(',')
      .map((name, i) => ({
        id: 'P' + (101 + i),
        name,
        job:
          i === 18
            ? 'Managing Director'
            : ['Designer', 'Design Lead', 'Developer', 'Copywriter', 'Producer', 'Researcher'][
                i % 6
              ],
        manager: i === 18 ? 'Studio board' : [1, 3].includes(i) ? 'Grace Wong' : 'Sam Park',
        status:
          i === 0 || i === 4 || i === 5 ? 'Starting' : i === 3 || i === 6 ? 'Leaving' : 'Active',
      }))
  const devices = Array.from({ length: 25 }, (_, i) => ({
    tag: 'SB-LT-' + String(i + 1).padStart(3, '0'),
    model: ['Lenovo ThinkPad T14', 'Dell Latitude 5440', 'HP EliteBook 840'][i % 3],
    state:
      i === 7
        ? 'Inspection'
        : i === 8
          ? 'Repair'
          : i === 9
            ? 'Retired'
            : i === 10
              ? 'Lost'
              : 'Available',
    warranty: date(i === 8 ? -20 : 80 + i * 29),
    compliance: simulatedCompliance(i),
    sync: i === 8 || i === 9 ? '' : date(i === 10 ? -40 : -1),
    loan: i === 11,
  }))
  const tickets: Ticket[] = []
  function add(
    n: number,
    p: number,
    kind: Ticket['kind'],
    title: string,
    due: string,
    flags: Partial<Ticket> = {},
  ) {
    tickets.push({
      id: 'DF-' + n,
      person: people[p].id,
      kind,
      title,
      due,
      status: 'Open',
      priority: 'Normal',
      owner: 'Jordan Lee',
      ...flags,
    })
  }
  add(1042, 0, 'Onboarding', 'New starter', monday)
  add(1041, 2, 'Support', 'Studio Wi-Fi drops during calls', date(-1), { priority: 'High' })
  add(1040, 3, 'Offboarding', 'Lost laptop investigation', date(-2), { priority: 'Urgent' })
  add(1039, 4, 'Onboarding', 'Start withdrawn · Release reservation', date(1), { withdrawn: true })
  add(1038, 5, 'Onboarding', 'Contractor induction', date(3), {
    account: true,
    access: 'Rejected',
    reason: 'Access to campaign layouts',
  })
  add(1037, 6, 'Offboarding', 'Recover loan laptop', date(0), {
    blocked: true,
    removed: true,
    observed: 'Removed',
  })
  add(1036, 12, 'Onboarding', 'Design team transfer', date(2), {
    account: true,
    access: 'Requested',
    reason: 'Prepare campaign layouts',
  })
  const custody: Custody[] = [],
    events: EventRow[] = []
  function log(
    n: number,
    action: string,
    note: string,
    tag = '',
    person = '',
    ticket = '',
    actor = 'Jordan Lee',
    role = 'Technician',
  ) {
    events.unshift({
      at: new Date(now - n * 60000).toISOString(),
      actor,
      role,
      person,
      ticket,
      tag,
      action,
      note,
    })
  }
  for (const [i, p] of [
    [0, 1],
    [1, 7],
    [2, 8],
    [3, 9],
    [4, 10],
    [5, 11],
    [6, 12],
    [7, 13],
    [10, 3],
    [11, 6],
    [14, 6],
    [12, 4],
    [20, 2],
    [15, 14],
    [16, 15],
    [17, 16],
    [18, 17],
    [19, 18],
    [21, 19],
  ]) {
    const d = devices[i],
      employee = people[p].id,
      stamp = (days: number) => new Date(now - days * 86400000).toISOString()
    d.state = i === 12 ? 'Reserved' : i === 7 || i === 10 ? d.state : 'Issued'
    custody.push({
      id: 'seed' + i,
      employee,
      tag: d.tag,
      reserved: stamp(51),
      issued: i === 12 ? null : stamp(50),
      ended: i === 7 ? stamp(1) : null,
      condition: i === 7 ? 'Good' : null,
    })
    log(i === 12 ? 73440 : 72000, i === 12 ? 'Reserve' : 'Issue', d.model, d.tag, employee)
  }
  log(1440, 'Return', 'Good · Inspection required', devices[7].tag, people[13].id)
  log(800, 'Repair', 'Cracked hinge', devices[8].tag)
  log(600, 'Retire', 'End of support', devices[9].tag)
  log(650, 'Request', 'Prepare campaign layouts', '', 'P113', 'DF-1036')
  log(580, 'Account', 'Contractor profile created', '', 'P106', 'DF-1038')
  log(530, 'Request', 'Access to campaign layouts', '', 'P106', 'DF-1038')
  log(475, 'Block', 'Sign-in blocked', '', 'P107', 'DF-1037')
  log(465, 'Remove', 'Design Studio membership removed', '', 'P107', 'DF-1037')
  log(500, 'Reject', 'Contract excludes client files', '', 'P106', 'DF-1038', 'Sam Park', 'Manager')
  log(
    200,
    'Comment',
    'Missing after transit. Escalate to incident response.',
    'SB-LT-011',
    'P104',
    'DF-1040',
  )
  log(
    80,
    'Comment',
    'Ethernet stable. Reproduced on studio AP only. Check roaming logs and hand over to Priya Shah.',
    '',
    'P103',
    'DF-1041',
  )
  log(30, 'Create', 'Onboarding request opened', '', 'P101', 'DF-1042', 'Sam Park', 'Manager')
  log(12, 'Assign', 'Assigned to Jordan Lee', '', 'P101', 'DF-1042')
  events.sort((a, b) => b.at.localeCompare(a.at))
  return {
    workspace: 'Saltbush Studio',
    role: 'Technician' as Role,
    people,
    tickets,
    devices,
    events,
    custody,
    tour: true,
    featured: 'DF-1042',
    jump: false,
  }
}
export type State = ReturnType<typeof seed>
export function ticketCustody(t: Ticket, c: Custody[]) {
  return c.filter(
    (x) =>
      x.employee === t.person &&
      (!x.ended || (t.kind === 'Onboarding' && t.status === 'Ready' && x.issued)),
  )
}
export function removalConfirmed(t: Ticket) {
  return t.removed && t.observed === 'Removed'
}
export function blockers(t: Ticket, c: Custody[]) {
  const own = ticketCustody(t, c)
  return (
    t.kind === 'Onboarding'
      ? [
          !t.account && 'Account setup',
          t.observed !== 'Confirmed' && 'Design Studio access',
          !own.some((x) => x.issued) && 'Laptop handover',
        ]
      : [
          !t.blocked && 'Sign-in block',
          !removalConfirmed(t) && 'Selected group removal',
          ...own.map((x) => x.tag + ' outstanding'),
        ]
  ).filter(Boolean) as string[]
}
export function requireRule(ok: unknown, msg = 'INVALID_TRANSITION'): asserts ok {
  if (!ok) throw new Error(msg)
}
