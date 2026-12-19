import { createHash } from 'node:crypto'
import type { LabResult, Reading, Mapping } from '../integrations/graph'
export type StoredLab = LabResult & { fingerprint: string }
export function labConfig(env: Record<string, string | undefined>) {
  const url = new URL(env.DATABASE_URL!)
  if (
    env.DESKFLOW_MODE !== 'lab' ||
    url.pathname !== '/deskflow_lab' ||
    !['localhost', '127.0.0.1'].includes(url.hostname)
  )
    throw Error('Local lab database required')
  const map = { user: env.LAB_USER, group: env.LAB_GROUP, device: env.LAB_DEVICE }
  const fingerprint = createHash('sha256')
    .update(JSON.stringify([env.LAB_TENANT, env.LAB_OPERATOR, env.LAB_CLIENT, map]))
    .digest('hex')
  return { map, fingerprint }
}
export function fresh(r: Reading, now: number) {
  const age = now - Date.parse(r.at || '')
  return !!r.value && !r.error && age >= 0 && age < 900000
}
export function pendingSync(fingerprint: string, expected: boolean, prior?: StoredLab) {
  const previous = prior?.fingerprint === fingerprint ? prior.sources : undefined
  const pending = (r?: Reading) => ({ ...r, error: 'Sign-in or sync incomplete' })
  return {
    fingerprint,
    expected,
    attempt: new Date().toISOString(),
    sources: {
      directory: pending(previous?.directory),
      membership: pending(previous?.membership),
      device: pending(previous?.device),
    },
  }
}

export function delegatedScopes(map: Mapping) {
  const scopes = []
  if (map.user) scopes.push('User.ReadBasic.All')
  if (map.user && map.group) scopes.push('GroupMember.ReadBasic.All')
  if (map.device) scopes.push('DeviceManagementManagedDevices.Read.All')
  if (!scopes.length) throw Error('No mapped sources')
  return scopes
}
