import type { Ticket } from '../domain/work'
export type MembershipObservation =
  'Unknown' | 'Pending' | 'Failed' | 'Stale' | 'Confirmed' | 'Removed'
// Independent from the private Graph reader. Only a simulated provisioning step
// makes the membership visible to this source.
export function simulatedMembership(t: Ticket): MembershipObservation {
  if (t.removed) return 'Removed'
  if (t.access === 'Provisioned' || t.access === 'Observed') return 'Confirmed'
  return t.access === 'Approved' ? 'Pending' : 'Unknown'
}
export function simulatedCompliance(index: number) {
  if (index === 8 || index === 9) return 'Unknown'
  if (index === 10) return 'Stale'
  return index === 6 ? 'Noncompliant' : 'Compliant'
}
