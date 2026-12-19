import { ReactNode, useState } from 'react'
import {
  Monitor,
  Check,
  Circle,
  ArrowRight,
  KeyRound,
  UserRound,
  ShieldCheck,
  FileDown,
} from 'lucide-react'
import {
  Ticket,
  Input,
  State,
  actors,
  Role,
  blockers,
  ticketCustody,
  removalConfirmed,
} from '../domain/work'
import { Badge, Panel, pretty, Act, ActionButton } from './Shared'
type Props = { t: Ticket; s: State; busy: boolean; act: Act; button: ActionButton; error: string }
function open(t: Ticket) {
  return ['Open', 'Escalated'].includes(t.status)
}
function noteForm(
  act: Act,
  busy: boolean,
  a: Input['action'],
  label: string,
  value = '',
  tag = '',
) {
  return (
    <form
      className="controls"
      onSubmit={(e) => {
        e.preventDefault()
        const form = e.currentTarget
        const note = String(new FormData(form).get('note'))
        if (!note.trim()) {
          form.querySelector('input')?.focus()
          return
        }
        act(a, { note, tag })
      }}
    >
      <label>
        {a === 'Return'
          ? 'Condition on receipt'
          : a === 'Request'
            ? 'Business reason'
            : a === 'Reject'
              ? 'Reason for rejection'
              : a === 'Resolve'
                ? 'Resolution summary'
                : 'Internal note'}
        <input
          name="note"
          autoComplete="off"
          pattern=".*\S.*"
          required
          maxLength={180}
          defaultValue={value}
        />
      </label>
      <button disabled={busy}>{label}</button>
    </form>
  )
}
function accessRejection(s: State, t: Ticket) {
  if (t.access === 'Rejected')
    return s.events.find((e) => e.ticket === t.id && e.action === 'Reject')?.note
}
export function Lifecycle({ t, s, act, busy, button, error }: Props) {
  const { custody, role, people, devices } = s,
    tech = role === 'Technician'
  const [picker, pick] = useState(false)
  const current = (tag: string) => custody.find((x) => x.tag === tag && !x.ended)
  const name = (id: string) => people.find((p) => p.id === id)?.name || 'Studio'
  const switchRole = (r: Role) => button('Switch to ' + actors[r], 'Role', { role: r })

  const on = t.kind === 'Onboarding',
    active = open(t),
    own = ticketCustody(t, custody),
    c = own[0],
    removed = removalConfirmed(t),
    approved = t.approvedBy,
    rejection = accessRejection(s, t)
  const gaps = blockers(t, custody)
  const rank = (tag: string) => (tag === 'SB-LT-014' ? 0 : tag === 'SB-LT-021' ? 1 : 2)
  const options = devices
    .filter((d) => d.state === 'Available' || (d.tag === 'SB-LT-021' && !!current(d.tag)))
    .sort((a, b) => rank(a.tag) - rank(b.tag))
  function task(
    icon: typeof Monitor,
    title: string,
    description: string,
    done: boolean,
    action?: ReactNode,
  ) {
    const Icon = icon
    return (
      <div className="task">
        <div className="row">
          <span className="icon">
            <Icon size={20} />
          </span>
          <div className="grow">
            <strong>{title}</strong>
            <small>{description}</small>
          </div>
          {done ? (
            <span className="done">
              <span className="sr">Complete</span>
              <Check size={16} />
            </span>
          ) : (
            <>
              <span className="sr">Pending</span>
              <Circle size={20} color="#76847b" />
            </>
          )}
        </div>
        {active && !done && <div className="action">{action}</div>}
      </div>
    )
  }
  if (t.status === 'Cancelled' || t.withdrawn)
    return (
      <Panel title={t.status === 'Cancelled' ? 'Onboarding cancelled' : 'Start withdrawn'}>
        <p>
          {t.status === 'Cancelled'
            ? 'Reservation released. No account was created.'
            : 'The start was cancelled. Release ' + c?.tag + ' before another issue.'}
        </p>
        {tech && active && button('Cancel starter and release reservation', 'Cancel')}
        {tech && !active && t.id === s.featured && button('Replay with a fresh employee', 'Replay')}
      </Panel>
    )
  const access = t.access
  const accessAction = !t.account ? null : access === 'Requested' ? (
    role === 'Manager' ? (
      <>
        {button('Approve access', 'Approve')}
        <details>
          <summary>Reject request</summary>
          {noteForm(act, busy, 'Reject', 'Reject access')}
        </details>
      </>
    ) : tech ? (
      switchRole('Manager')
    ) : null
  ) : !tech ? null : access === 'Approved' ? (
    button('Simulate provisioning', 'Provision')
  ) : access === 'Provisioned' ? (
    button('Verify membership', 'Observe')
  ) : (
    noteForm(
      act,
      busy,
      'Request',
      'Request manager approval',
      rejection ? '' : 'Create and edit client design files',
    )
  )
  return (
    <Panel
      title={on ? 'Day-one checklist' : 'Last-day checklist'}
      extra={
        <span className="progress">
          {3 - (on ? gaps.length : Number(!t.blocked) + Number(!removed) + Number(!!c))} of 3
          complete
        </span>
      }
    >
      {!tech && !(role === 'Manager' && access === 'Requested') && (
        <div className="roleHint">
          <p>Continue as the demo technician to manage this request.</p>
          {switchRole('Technician')}
        </div>
      )}
      {on ? (
        <>
          <div className="meter">
            <i style={{ width: ((3 - gaps.length) * 100) / 3 + '%' }} />
          </div>
          {task(
            Monitor,
            'Laptop handover',
            c?.issued
              ? (c.ended ? 'Handed over and returned · ' : 'Issued · ') + c.tag
              : c
                ? 'Reserved · ' + c.tag
                : 'Choose an available Windows laptop',
            !!c?.issued,
            tech &&
              (c ? (
                button('Record handover', 'Issue', { tag: c.tag })
              ) : picker ? (
                <div className="picker">
                  {!options.some((d) => d.state === 'Available') && (
                    <p className="warning">
                      No laptops available. Review devices awaiting inspection.
                    </p>
                  )}
                  {options.map((d) => (
                    <div key={d.tag}>
                      <strong>{d.tag}</strong>
                      <small>{d.model} · Windows 11</small>
                      {current(d.tag) ? (
                        <small className="danger">
                          Unavailable · {d.state === 'Reserved' ? 'Reserved for' : 'Issued to'}{' '}
                          {name(current(d.tag)!.employee)}
                        </small>
                      ) : (
                        button('Reserve ' + d.tag, 'Reserve', { tag: d.tag })
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <button onClick={() => pick(true)}>
                  Assign laptop <ArrowRight size={16} />
                </button>
              )),
          )}
          {task(
            UserRound,
            'Account setup',
            t.account ? 'Account created · Simulated' : 'Create a Microsoft Entra ID account',
            !!t.account,
            tech && c?.issued && button('Simulate account setup', 'Account'),
          )}
          {task(
            KeyRound,
            'Design Studio access',
            (access || 'Manager approval required') +
              (approved ? (access === 'Approved' ? ' by ' : ' · Approved by ') + approved : '') +
              (t.reason ? ' · ' + t.reason : '') +
              (rejection ? ' · Rejected because ' + rejection : ''),
            t.observed === 'Confirmed',
            accessAction,
          )}
          {active && !gaps.length && tech && button('Mark starter ready', 'Ready')}
          {t.status === 'Ready' && !t.linked && tech && button('Jump to last day', 'Depart')}
          {active && tech && !t.account && !t.access && !c?.issued && (
            <details>
              <summary>Cancel onboarding</summary>
              {button('Cancel starter and release reservation', 'Cancel', {}, true)}
            </details>
          )}
        </>
      ) : (
        <>
          {t.linked && <p>Simulated time jump · 180 days later</p>}
          {task(
            ShieldCheck,
            'Block sign-in',
            t.blocked ? 'Blocked · Simulated' : 'Microsoft Entra ID',
            !!t.blocked,
            tech && button('Simulate sign-in block', 'Block'),
          )}
          {task(
            KeyRound,
            'Selected group membership',
            removed
              ? 'Design Studio · Removal verified'
              : t.removed
                ? 'Removal unverified · Retry'
                : 'Design Studio',
            !!removed,
            tech && button('Remove group access', 'Remove'),
          )}
          {removed && t.blocked && c && (
            <p className="warning">Access removed · Laptop outstanding</p>
          )}
          {own.map((x) => (
            <div key={x.tag}>
              {task(
                Monitor,
                x.tag,
                t.owner + ' · Expected ' + pretty(t.due),
                false,
                tech &&
                  (devices.find((d) => d.tag === x.tag)?.state === 'Lost' ? (
                    <p className="danger">Lost device · Escalate for investigation</p>
                  ) : (
                    noteForm(act, busy, 'Return', 'Record return', 'Good', x.tag)
                  )),
              )}
            </div>
          ))}
          {!c && <p>No equipment outstanding. Check inspection status in Devices.</p>}
          {active && tech && button('Close offboarding', 'Close', {}, !!c)}
          {error && (
            <p role="alert" className="danger">
              {error}
            </p>
          )}
          {!active &&
            t.linked === s.featured &&
            tech &&
            button('Replay with a fresh employee', 'Replay')}
        </>
      )}
      {(!on || c?.issued) && (
        <a className="download" href={'/api/report?id=' + t.id}>
          <FileDown size={17} />
          Export handover PDF
        </a>
      )}
    </Panel>
  )
}
export function Management({ t, s, act, busy, button }: Props) {
  const tech = s.role === 'Technician'

  return (
    <Panel title={t.title} extra={<Badge>{t.status}</Badge>}>
      <p>
        {t.kind} · {t.priority} priority · {t.owner} · Due {pretty(t.due)}
      </p>
      {t.resolution && <p>Resolution · {t.resolution}</p>}
      {open(t) && tech && (
        <>
          <details open={t.kind === 'Support' || t.title.includes('Lost')}>
            <summary>Manage request</summary>
            <form
              className="controls"
              key={t.id + t.owner + t.priority + t.due}
              onSubmit={(e) => {
                e.preventDefault()
                act('Update', Object.fromEntries(new FormData(e.currentTarget)))
              }}
            >
              <label>
                Owner
                <select name="owner" defaultValue={t.owner}>
                  <option>Jordan Lee</option>
                  <option>Priya Shah</option>
                </select>
              </label>
              <label>
                Priority
                <select name="priority" defaultValue={t.priority}>
                  {['Low', 'Normal', 'High', 'Urgent'].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Due
                <input name="due" type="date" defaultValue={t.due} required />
              </label>
              <button disabled={busy}>Save</button>
            </form>
            {t.status === 'Open' && button('Escalate to Priya', 'Escalate', {}, true)}
            <div key={s.events.filter((e) => e.ticket === t.id && e.action === 'Comment').length}>
              {noteForm(act, busy, 'Comment', 'Add comment')}
            </div>
            {t.kind === 'Support' && noteForm(act, busy, 'Resolve', 'Resolve ticket')}
          </details>
        </>
      )}
    </Panel>
  )
}
