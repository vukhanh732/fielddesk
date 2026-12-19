import type { ReactNode } from 'react'
import type { Input } from '../domain/work'
export type Act = (action: Input['action'], options?: Partial<Input>) => Promise<void>
export type ActionButton = (
  label: string,
  a: Input['action'],
  opts?: Partial<Input>,
  secondary?: boolean,
) => ReactNode
export function Panel({
  title,
  children,
  extra,
}: {
  title: string
  children: ReactNode
  extra?: ReactNode
}) {
  return (
    <section>
      <div className="row heading">
        <h2>{title}</h2>
        {extra}
      </div>
      {children}
    </section>
  )
}
export const pretty = (date: string) =>
  new Date(date).toLocaleDateString('en-AU', {
    timeZone: 'Australia/Sydney',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
export const stamp = (date: string) =>
  pretty(date) +
  ' · ' +
  new Date(date).toLocaleTimeString('en-AU', {
    timeZone: 'Australia/Sydney',
    hour: 'numeric',
    minute: '2-digit',
  })
export function Badge({ children }: { children: string }) {
  return (
    <span
      className={
        'badge ' +
        (/Lost|Overdue|Rejected|Noncompliant|Urgent/.test(children)
          ? 'red'
          : /Open|Starting|Pending|Leaving|Inspection|Unknown|Reserved|Stale|Escalated/.test(
                children,
              )
            ? 'amber'
            : '')
      }
    >
      <i />
      {children}
    </span>
  )
}
