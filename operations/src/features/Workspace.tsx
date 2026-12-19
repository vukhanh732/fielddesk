'use client'
import { SecurityLink, SecurityPage } from './Field'
import { Panel, Badge, stamp, pretty } from './Shared'
import { NewRequest } from './NewRequest'
import { Lifecycle, Management } from './Lifecycle'
import Link from 'next/link'
import { useState, useEffect, useRef } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  CalendarDays,
  Wrench,
  Users,
  TicketCheck,
  LaptopMinimal,
  History,
  Search,
  ChevronRight,
  Clock3,
  ArrowRight,
  Building2,
  ShieldCheck,
  X,
  Menu,
  ArrowUpRight,
  Monitor,
  Activity,
  TriangleAlert,
} from 'lucide-react'
import { actors, State, Input, Ticket, day, blockers, Role, removalConfirmed } from '../domain/work'
import { Avatar, Brand, Laptop } from './Art'
type Data = { state: State; version: number; redirect?: string; error?: string }
const nav = [
  ['Today', CalendarDays],
  ['People', Users],
  ['Requests', TicketCheck],
  ['Devices', LaptopMinimal],
  ['Activity', History],
  ['Tools', Wrench],
] as const
const post = async (op: string, body: unknown = {}): Promise<Data> =>
  (
    await fetch('/api/' + op, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  ).json()
let starting: Promise<Data> | undefined
const errors: Record<string, string> = {
  WORKSPACE_FULL: 'Demo limit reached. Use a fresh browser profile for another session.',
  RETURN_OUTSTANDING: 'Laptop outstanding. Record the return before closing this request.',
  ACCESS_OUTSTANDING: 'Complete both access removal tasks first.',
  CONFLICT: 'Another tab changed this record. Review the refreshed details and try again.',
  FORBIDDEN: 'Switch to the authorised role for this action.',
  ASSET_UNAVAILABLE: 'This device is already assigned or unavailable.',
  SESSION_EXPIRED: 'Session expired. A fresh workspace has been created.',
}
function tourHint(t: Ticket, s: State, error: string) {
  if (t.kind === 'Offboarding') {
    if (t.status === 'Closed') return 'Export the record or replay'
    if (!t.blocked) return 'Block sign-in'
    if (!removalConfirmed(t)) return 'Remove Design Studio access'
    if (s.custody.some((x) => x.employee === t.person && !x.ended)) {
      return error === errors.RETURN_OUTSTANDING
        ? 'Check the condition and record the return'
        : 'Try closing before the laptop returns'
    }
    return 'Close the departure request'
  }
  if (t.linked) return 'Open the linked last-day ticket'
  if (t.status === 'Cancelled') return 'Start a fresh scenario'
  if (t.status === 'Ready') return 'Ready for day one'
  const unit = s.custody.find((x) => x.employee === t.person && !x.ended)
  if (!unit) return 'Compare laptops and reserve an available one'
  if (!unit.issued) return 'Complete handover of ' + unit.tag
  if (t.access === 'Requested') return 'Review the request as Sam Park'
  if (t.access === 'Approved') return 'Provision the approved access'
  if (t.access === 'Provisioned') return 'Check the observed membership'
  return blockers(t, s.custody)[0] || 'Confirm readiness'
}

export default function Workspace({ path: [page, id] }: { path: string[] }) {
  const params = useSearchParams(),
    filter = params.get('filter'),
    query = params.get('q') || ''
  const [data, set] = useState<Data>(),
    [busy, wait] = useState(false),
    [error, warn] = useState(''),
    [message, say] = useState(''),
    [menu, toggle] = useState(false),
    [term, search] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const start = () => {
      starting ??= post('session').finally(() => (starting = undefined))
      starting
        .then((x) => (x.error ? warn(x.error) : set(x)))
        .catch(() => warn('Connection failed'))
    }
    start()
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) start()
    }
    const keys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        dialog.current?.showModal()
      }
    }
    window.addEventListener('pageshow', restore)
    window.addEventListener('keydown', keys)
    return () => {
      window.removeEventListener('pageshow', restore)
      window.removeEventListener('keydown', keys)
    }
  }, [])
  if (!data)
    return (
      <main role="status">
        {error ? <Link href="/today">{error} · Retry</Link> : 'Opening Saltbush Studio…'}
      </main>
    )
  const s = data.state,
    { people, tickets, devices, events, custody, role } = s,
    tech = role === 'Technician',
    today = day(Date.now()),
    demo = tickets.find((x) => x.id === s.featured),
    resume = demo?.linked || s.featured
  const name = (id: string) => people.find((p) => p.id === id)?.name || 'Studio'
  const open = (t: Ticket) => ['Open', 'Escalated'].includes(t.status)
  const personId = page === 'people' ? id : tickets.find((x) => x.id === id)?.person
  const person = people.find((p) => p.id === personId),
    related = tickets.filter((t) => t.person === personId)
  const ticket =
    page === 'requests'
      ? tickets.find((t) => t.id === id)
      : related.find((t) => open(t) && t.kind !== 'Support') || related.find(open) || related[0]
  const device = devices.find((x) => x.tag === id)
  const current = (tag: string) => custody.find((x) => x.tag === tag && !x.ended)
  async function act(action: Input['action'], options: Partial<Input> = {}) {
    if (busy) return
    if (action === 'Cancel' && !confirm('Cancel onboarding and release the reservation?')) return
    wait(true)
    warn('')
    say('')
    try {
      const res = await post('command', {
        version: data!.version,
        action,
        ticket: ticket?.id,
        ...options,
      })
      if (res.error) {
        warn(errors[res.error] || res.error.replaceAll('_', ' '))
        if (['CONFLICT', 'SESSION_EXPIRED'].includes(res.error)) {
          const fresh = await post('session')
          if (!fresh.error) set(fresh)
        }
        return
      }
      if (res.redirect) {
        location.assign(
          res.redirect +
            (action === 'Replay' || (action === 'Depart' && params.has('tour') && s.tour)
              ? '?tour=1'
              : ''),
        )
        return
      }
      set(res)
      say(action + ' saved')
    } catch {
      warn('Connection failed. Reload to check the latest record.')
    } finally {
      wait(false)
    }
  }
  const button = (
    label: string,
    a: Input['action'],
    opts: Partial<Input> = {},
    secondary = false,
  ) => (
    <button disabled={busy} className={secondary ? 'secondary' : ''} onClick={() => act(a, opts)}>
      {label}
      {!secondary && <ArrowRight size={16} />}
    </button>
  )
  const collections = [
    ...people.map((p) => ['people', p.id, p.name, p.job, p.status]),
    ...tickets.map((t) => ['requests', t.id, t.title, name(t.person), t.status]),
    ...devices.map((d) => [
      'devices',
      d.tag,
      d.model,
      current(d.tag) ? name(current(d.tag)!.employee) : 'No custodian',
      d.state,
    ]),
  ]
  const match = (r: string[], q: string) => r.join(' ').toLowerCase().includes(q.toLowerCase())
  const groups: Record<string, Ticket[]> = {
    'Upcoming starters': tickets.filter(
      (t) =>
        open(t) &&
        t.kind === 'Onboarding' &&
        people.find((p) => p.id === t.person)?.status === 'Starting' &&
        !t.withdrawn,
    ),
    'Outstanding returns': tickets.filter(
      (t) =>
        open(t) &&
        t.kind === 'Offboarding' &&
        custody.some((x) => x.employee === t.person && !x.ended),
    ),
    'Pending approvals': tickets.filter((t) => t.access === 'Requested'),
    'Overdue support': tickets.filter((t) => open(t) && t.kind === 'Support' && t.due < today),
  }
  const row = ([type, key, title, sub, status]: string[]) => {
    const t = tickets.find((x) => x.id === key)
    return (
      <a className="row list" key={key} href={'/' + type + '/' + key}>
        {type === 'people' ? (
          <Avatar name={title} />
        ) : type === 'devices' ? (
          <Monitor />
        ) : (
          <TicketCheck />
        )}
        <div className="grow">
          <strong>{title}</strong>
          <small>
            <code>{key}</code> · {sub}
            {t && ' · ' + t.owner + ' · ' + t.priority + ' · Due ' + pretty(t.due)}
          </small>
        </div>
        <Badge>{t && open(t) && t.due < today ? 'Overdue' : status}</Badge>
        <ChevronRight />
      </a>
    )
  }
  const list = (rows: string[][]) => (rows.length ? rows.map(row) : <p>No matching records.</p>)
  const ticketRows = (ts: Ticket[]) => collections.filter((r) => ts.some((t) => t.id === r[1]))
  function timeline(rows: State['events']) {
    return rows.length ? (
      rows.map((e, i) => (
        <a
          className="event"
          key={i}
          href={e.ticket ? '/requests/' + e.ticket : e.tag ? '/devices/' + e.tag : '/today'}
        >
          <span>
            <Activity size={15} />
          </span>
          <div>
            <strong>
              {(
                {
                  Assign: 'Technician assigned',
                  Create: 'Request created',
                  Issue: 'Laptop handed over',
                  Request: 'Design Studio access requested',
                  Approve: 'Design Studio access approved',
                  Reject: 'Access request declined',
                  Provision: 'Group change provisioned',
                  Reserve: 'Laptop reserved',
                  Return: 'Equipment received',
                  Pass: 'Inspection passed',
                  Repair: 'Sent for repair',
                  Ready: 'Ready for day one',
                  Depart: 'Offboarding opened',
                  Close: 'Offboarding closed',
                  Comment: 'Internal note',
                  Escalate: 'Request escalated',
                  Role: 'Demo role switched',
                  Resolve: 'Request resolved',
                  Observe: 'Membership confirmed',
                  Remove: 'Selected membership removed',
                  Block: 'Sign-in blocked',
                  Account: 'Account created',
                } as Record<string, string>
              )[e.action] || e.action}{' '}
              {e.tag}
            </strong>
            {e.note && <div>{e.note}</div>}
            <small>
              {e.actor} · {e.role} · {stamp(e.at)} Sydney{' '}
              {page === 'activity' && ' · ' + name(e.person) + (e.ticket ? ' · ' + e.ticket : '')}
            </small>
          </div>
        </a>
      ))
    ) : (
      <p>No activity recorded.</p>
    )
  }
  function directory() {
    const rows = collections.filter(
      (r) =>
        r[0] === page &&
        match(r, query) &&
        (!filter ||
          (Object.hasOwn(groups, filter)
            ? groups[filter].some((t) => t.id === r[1])
            : filter === r[4] ||
              tickets.some(
                (t) => t.id === r[1] && [t.kind, t.priority, t.owner].includes(filter),
              ))),
    )
    return (
      <>
        <h1>{page[0].toUpperCase() + page.slice(1)}</h1>
        {tech && page === 'requests' && <NewRequest s={s} today={today} act={act} busy={busy} />}
        <form className="controls">
          <input
            name="q"
            aria-label={'Search ' + page}
            placeholder={'Search ' + page + '…'}
            defaultValue={query}
          />
          <select aria-label="Filter" name="filter" defaultValue={filter || ''}>
            <option value="">All records</option>
            {[
              ...new Set([
                ...collections.filter((x) => x[0] === page).map((x) => x[4]),
                ...(page === 'requests'
                  ? [
                      ...Object.keys(groups),
                      ...tickets.flatMap((t) => [t.kind, t.priority, t.owner]),
                    ]
                  : []),
              ]),
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button>Apply</button>
          <a href={'/' + page}>Clear</a>
        </form>
        <Panel title={filter || 'All ' + page} extra={String(rows.length)}>
          {list(rows)}
        </Panel>
      </>
    )
  }
  function activity() {
    const keys = ['person', 'actor', 'action', 'date'] as const
    return (
      <>
        <h1>Activity</h1>
        <form className="controls">
          {keys.map((k) =>
            k === 'date' ? (
              <input
                key={k}
                aria-label="Sydney date"
                type="date"
                name={k}
                defaultValue={params.get(k) || ''}
              />
            ) : (
              <select key={k} name={k} aria-label={k} defaultValue={params.get(k) || ''}>
                <option value="">Any {k}</option>
                {[...new Set(events.map((e) => e[k]).filter(Boolean))].map((x) => (
                  <option key={x} value={x}>
                    {k === 'person' ? name(x) : x}
                  </option>
                ))}
              </select>
            ),
          )}
          <button>Filter</button>
          <Link href="/activity">Clear</Link>
        </form>
        <Panel title="Audit history">
          {timeline(
            events.filter((e) =>
              keys.every(
                (k) =>
                  !params.get(k) || params.get(k) === (k === 'date' ? day(Date.parse(e.at)) : e[k]),
              ),
            ),
          )}
        </Panel>
      </>
    )
  }
  function asset() {
    if (!device) return <h1>Device unavailable</h1>
    const d = device
    return (
      <>
        <h1>{d.tag}</h1>
        <div className="grid">
          <div>
            <Panel title={d.model} extra={<Badge>{d.state}</Badge>}>
              <Laptop tag={d.tag} />
              <SecurityLink tag={d.tag} />
              {d.tag === 'SB-LT-014' && d.state === 'Available' && !ticket && (
                <a className="btn" href={'/requests/' + resume + '?tour=1'}>
                  Open staff handover <ArrowUpRight size={16} />
                </a>
              )}
              <p>Windows 11 · {d.loan ? 'Loan pool' : 'Standard fleet'}</p>
              <p>
                Warranty {d.warranty < today ? 'expired' : 'ends'} {pretty(d.warranty)}
              </p>
              {tech && ['Inspection', 'Repair'].includes(d.state) && (
                <div className="buttons">
                  {button('Pass inspection', 'Pass', { tag: d.tag })}
                  {d.state === 'Inspection' &&
                    button('Send for repair', 'Repair', { tag: d.tag }, true)}
                </div>
              )}
            </Panel>
            <Panel title="Custody history">
              {custody
                .filter((c) => c.tag === id)
                .map((c) => (
                  <p key={c.id}>
                    <a href={'/people/' + c.employee}>{name(c.employee)}</a>
                    <br />
                    Reserved {pretty(c.reserved)} {c.issued ? '· Issued ' + pretty(c.issued) : ''}
                    <br />
                    {c.ended
                      ? c.issued
                        ? 'Returned ' + pretty(c.ended) + ' · ' + c.condition
                        : 'Released ' + pretty(c.ended)
                      : c.issued
                        ? 'Current custodian'
                        : 'Reservation only'}
                  </p>
                ))}
              {!custody.some((c) => c.tag === id) && <p>No assignments yet.</p>}
            </Panel>
          </div>
          <div>
            <Panel title="Intune · Simulated">
              <Badge>{d.compliance}</Badge>
              <p>Last sync · {d.sync ? pretty(d.sync) : 'Unknown'}</p>
            </Panel>
            <Panel title="Device activity">{timeline(events.filter((e) => e.tag === id))}</Panel>
          </div>
        </div>
      </>
    )
  }
  function record() {
    if (!person) return <h1>Record unavailable</h1>
    const t = ticket,
      featured = t && (s.featured === t.id || s.featured === t.linked),
      units = custody.filter((x) => x.employee === person.id),
      unit = units.find((x) => !x.ended) || units[0],
      d = unit
        ? devices.find((x) => x.tag === unit.tag)
        : ticket?.kind === 'Onboarding' && open(ticket)
          ? devices.find((x) => x.tag === 'SB-LT-014' && x.state === 'Available') ||
            devices.find((x) => x.state === 'Available')
          : undefined,
      on = related.find((x) => x.kind === 'Onboarding'),
      off = related.find((x) => x.kind === 'Offboarding')
    const guide = featured && params.get('tour') && s.tour
    return (
      <>
        <div className="breadcrumb">
          <a href={'/' + page}>{page === 'people' ? 'People' : 'Requests'}</a>
          <ChevronRight size={14} />
          {page === 'people' ? (
            person.name
          ) : (
            <>
              <code>{t?.id}</code> / {t?.kind}
            </>
          )}
        </div>
        <div className="profile row">
          <Avatar name={person.name} />
          <div className="grow">
            <h1>
              <a href={'/people/' + person.id}>{person.name}</a>
            </h1>
            <div>
              {person.job} · Reports to {person.manager}
            </div>
          </div>
          <div className="status">
            {person.status === 'Starting' && on ? (
              <span className="start">
                <CalendarDays size={16} />
                Starts{' '}
                {new Date(on.due).toLocaleDateString('en-AU', {
                  weekday: 'long',
                  timeZone: 'Australia/Sydney',
                })}
              </span>
            ) : (
              <Badge>{person.status}</Badge>
            )}
          </div>
        </div>
        {guide && (
          <div className="tour row" aria-live="polite">
            <Clock3 size={18} />
            <div className="grow">90-second demo · {tourHint(t, s, error)}</div>
            <button aria-label="Dismiss guide" onClick={() => act('Dismiss')}>
              <X size={17} />
            </button>
          </div>
        )}
        <div className="grid">
          <div>
            {t && t.kind !== 'Support' && (
              <Lifecycle t={t} s={s} busy={busy} act={act} button={button} error={error} />
            )}
            {t?.linked && (
              <a
                className="btn secondary"
                href={'/requests/' + t.linked + (guide ? '?tour=1' : '')}
              >
                Linked request · {t.linked}
                <ArrowRight size={16} />
              </a>
            )}
            {t && <Management t={t} s={s} busy={busy} act={act} button={button} error={error} />}
            {t?.kind === 'Support' && (
              <Panel title="Ticket history">
                {timeline(events.filter((e) => e.ticket === t.id))}
              </Panel>
            )}
            <Panel title="Linked requests">{list(ticketRows(related))}</Panel>
          </div>
          <div>
            <Panel
              title={
                unit?.ended
                  ? 'Previous equipment'
                  : unit
                    ? 'Assigned equipment'
                    : 'Available equipment'
              }
              extra={
                <Link href="/devices">
                  Devices <ArrowUpRight size={14} />
                </Link>
              }
            >
              {d && (unit || d.state === 'Available') ? (
                <div className="equipment">
                  <Laptop tag={d.tag} />
                  <div>
                    <a href={'/devices/' + d.tag}>
                      <code>{d.tag}</code>
                    </a>
                    <div>{d.model}</div>
                    <small>Windows 11 {d.loan ? '· Loan' : ''}</small>
                    <Badge>{unit?.ended ? (unit.issued ? 'Returned' : 'Released') : d.state}</Badge>
                  </div>
                </div>
              ) : (
                <p>No current device.</p>
              )}
              {d && <SecurityLink tag={d.tag} />}
              {units.map((x) => (
                <a className="history" key={x.id} href={'/devices/' + x.tag}>
                  {x.tag} ·{' '}
                  {x.ended ? x.condition : x.issued ? 'Issued to ' + person.name : 'Reserved'} ·
                  View history
                </a>
              ))}
            </Panel>
            {t?.kind !== 'Support' && (
              <Panel
                title="Recent activity"
                extra={
                  <a href={'/activity?person=' + person.id}>
                    View all <ArrowUpRight size={14} />
                  </a>
                }
              >
                {timeline(events.filter((e) => e.person === person.id).slice(0, 5))}
              </Panel>
            )}
            <Panel title="Selected group membership">
              <p>
                Design Studio ·{' '}
                {on?.approvedBy ? 'Approved by ' + on.approvedBy : on?.access || 'Unknown'}
              </p>
              <p>
                Observed ·{' '}
                {off?.removed
                  ? removalConfirmed(off)
                    ? 'Removed'
                    : 'Unverified'
                  : on?.observed || 'Unknown'}{' '}
                (simulated)
              </p>
            </Panel>
          </div>
        </div>
      </>
    )
  }
  return (
    <div className="shell">
      <a className="skip" href="#content">
        Skip navigation
      </a>
      <aside className={menu ? 'expanded' : ''}>
        <Brand />
        <nav id="workspace-navigation">
          {nav.map(([title, Icon]) => (
            <a
              key={title}
              href={'/' + title.toLowerCase()}
              aria-current={page === title.toLowerCase() ? 'page' : undefined}
            >
              <Icon size={19} />
              {title}
            </a>
          ))}
          <SecurityPage>
            <ShieldCheck size={19} />
            Security
          </SecurityPage>
        </nav>
        <footer>
          <ShieldCheck size={18} />
          Synthetic demo
          <br />
          Microsoft simulated
        </footer>
      </aside>
      <div className="work">
        <header>
          <button
            className="menu"
            aria-controls="workspace-navigation"
            aria-label="Toggle navigation"
            aria-expanded={menu}
            onClick={() => {
              toggle(!menu)
              if (!menu)
                requestAnimationFrame(() =>
                  document.querySelector<HTMLElement>('nav a[aria-current]')?.focus(),
                )
            }}
          >
            <Menu />
          </button>
          <span className="company">
            <Building2 size={17} />
            Saltbush Studio
          </span>
          <button
            className="search"
            aria-label="Search workspace"
            onClick={() => dialog.current?.showModal()}
          >
            <Search size={17} />
            <span>Search people, tickets, devices</span>
            <kbd>Ctrl K</kbd>
          </button>
          <label className="identity">
            <span className="avatar">{actors[role].split(' ').map((x) => x[0])}</span>
            <span>
              {actors[role]}
              <select
                aria-label="Demo role"
                value={role}
                onChange={(e) => act('Role', { role: e.target.value as Role })}
              >
                {Object.keys(actors).map((r) => (
                  <option key={r} value={r}>
                    Demo {r.toLowerCase()}
                  </option>
                ))}
              </select>
            </span>
          </label>
        </header>
        <main id="content">
          <div className="mobileOnly">Synthetic demo · Microsoft simulated</div>
          {error && ticket?.kind !== 'Offboarding' && (
            <div className="danger" role="alert">
              <TriangleAlert size={16} /> {error}
            </div>
          )}
          <span className="sr" role="status">
            {busy ? 'Saving…' : message}
          </span>
          {page === 'today' ? (
            <>
              <div className="row heading">
                <h1>Service desk</h1>
                <a className="btn secondary" href={'/requests/' + resume + '?tour=1'}>
                  {name(demo!.person)}’s demo <ArrowRight size={16} />
                </a>
              </div>
              <p className="deskPurpose">
                Manage staff arrivals and departures. Assign laptops, approve access and track
                returns.
              </p>
              <h2 className="deskLabel">Featured laptop · {name(demo!.person)}’s scenario</h2>
              <div className="dispatch">
                <Link href="/devices/SB-LT-014">
                  <LaptopMinimal size={19} /> SB-LT-014 · Device record
                </Link>
                <SecurityLink tag="SB-LT-014" />
              </div>
              <h2 className="deskLabel">Requests by next action · {pretty(today)} · Sydney</h2>
              <div className="grid today">
                {Object.entries(groups).map(([title, ts]) => (
                  <Panel
                    key={title}
                    title={title}
                    extra={
                      <a href={'/requests?filter=' + encodeURIComponent(title)}>
                        {ts.length} {ts.length === 1 ? 'request' : 'requests'}{' '}
                        <ArrowUpRight size={16} />
                      </a>
                    }
                  >
                    {list(ticketRows(ts))}
                  </Panel>
                ))}
              </div>
            </>
          ) : page === 'activity' ? (
            activity()
          ) : !id ? (
            directory()
          ) : page === 'devices' ? (
            asset()
          ) : (
            record()
          )}
        </main>
      </div>
      <dialog ref={dialog} aria-label="Search workspace">
        <form
          method="dialog"
          className="row"
          onSubmit={(e) => {
            if (
              !(e.nativeEvent as SubmitEvent).submitter ||
              document.activeElement?.tagName === 'INPUT'
            ) {
              e.preventDefault()
              dialog.current?.querySelector<HTMLAnchorElement>('a.list')?.click()
            }
          }}
        >
          <input
            aria-label="Search records"
            placeholder="Name, ticket or asset tag…"
            value={term}
            onChange={(e) => search(e.target.value)}
          />
          <button aria-label="Close search">
            <X />
          </button>
        </form>
        {list(collections.filter((r) => match(r, term)).slice(0, 12))}
      </dialog>
    </div>
  )
}
