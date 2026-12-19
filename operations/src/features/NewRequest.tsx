import { State, offset } from '../domain/work'
import type { Act } from './Shared'
export function NewRequest({
  s: { people, tickets },
  today,
  act,
  busy,
}: {
  s: State
  today: string
  act: Act
  busy: boolean
}) {
  const staff = people.filter(
    (x) =>
      x.status === 'Active' && !tickets.some((t) => t.person === x.id && t.kind === 'Onboarding'),
  )
  return (
    <details className="new">
      <summary>New request</summary>
      <p>Use fictional details only. New starters join Sam Park’s design team.</p>
      <form
        className="controls"
        onSubmit={(e) => {
          e.preventDefault()
          act('Hire', Object.fromEntries(new FormData(e.currentTarget)))
        }}
      >
        <label>
          Start date
          <input type="date" required name="due" defaultValue={offset(Date.parse(today), 5)} />
        </label>
        <button disabled={busy}>Onboard a fictional starter</button>
      </form>
      <form
        className="controls"
        onSubmit={(e) => {
          e.preventDefault()
          act('Support', Object.fromEntries(new FormData(e.currentTarget)))
        }}
      >
        <label>
          Employee
          <select name="person">
            {people.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Priority
          <select name="priority" defaultValue="Normal">
            {['Low', 'Normal', 'High', 'Urgent'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Due date
          <input type="date" required name="due" defaultValue={today} />
        </label>
        <label>
          Issue summary
          <input required maxLength={90} name="note" />
        </label>
        <button disabled={busy}>Create support ticket</button>
      </form>
      {staff.length > 0 && (
        <form
          className="controls"
          onSubmit={(e) => {
            e.preventDefault()
            act('Leave', Object.fromEntries(new FormData(e.currentTarget)))
          }}
        >
          <label>
            Current employee
            <select name="person">
              {staff.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Last day
            <input type="date" required name="due" defaultValue={today} />
          </label>
          <button disabled={busy}>Open offboarding</button>
        </form>
      )}
    </details>
  )
}
