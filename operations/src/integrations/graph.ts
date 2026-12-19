import { z } from 'zod'
export type Source = 'directory' | 'membership' | 'device'
export type Reading = { value?: string; at?: string; error?: string }
export type LabResult = { sources: Record<Source, Reading>; expected: boolean; attempt: string }
export type Mapping = { user?: string; group?: string; device?: string }
const root = 'https://graph.microsoft.com/v1.0/'
const schema = z.object({
  error: z.never().optional(),
  '@odata.count': z.number().int().nonnegative().optional(),
  value: z.array(z.object({ id: z.guid() }).passthrough()),
  '@odata.nextLink': z.string().url().optional(),
})
export async function collect(path: string, token: string, http: typeof fetch = fetch) {
  const initial = new URL(root + path)
  let url = initial
  let expectedCount: number | undefined
  const seen = new Set<string>()
  const items = []
  for (let page = 0; page < 50; page++) {
    if (
      url.origin !== initial.origin ||
      url.pathname !== initial.pathname ||
      url.username ||
      url.password
    )
      throw Error('Unsafe pagination')
    const read = () =>
      http(url, {
        headers: { Authorization: 'Bearer ' + token },
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      })
    let res = await read()
    if (res.status === 429) {
      const delay = res.headers.get('retry-after')
      if (delay && /^\d+$/.test(delay) && Number(delay) <= 5) {
        await new Promise((done) => setTimeout(done, Number(delay) * 1000))
        res = await read()
      }
    }
    if (res.status !== 200)
      throw Error(
        res.status === 401
          ? 'Session expired'
          : res.status === 403
            ? 'Check consent, role and licence'
            : res.status === 429
              ? 'Throttled · retry later'
              : 'Graph read failed',
      )
    const result = schema.safeParse(await res.json())
    if (!result.success) throw Error('Incomplete response')
    expectedCount ??= result.data['@odata.count']
    for (const row of result.data.value) {
      const key = row.id.toLowerCase()
      if (seen.has(key)) throw Error('Incomplete pagination')
      seen.add(key)
      items.push(row)
    }
    const next = result.data['@odata.nextLink']
    if (!next) {
      if (expectedCount !== undefined && expectedCount !== items.length)
        throw Error('Incomplete pagination')
      return items
    }
    url = new URL(next)
  }
  throw Error('Incomplete pagination')
}
const deviceFields = z.object({
  complianceState: z
    .enum([
      'unknown',
      'compliant',
      'noncompliant',
      'conflict',
      'error',
      'inGracePeriod',
      'configManager',
    ])
    .nullish(),
  lastSyncDateTime: z.iso.datetime({ offset: true }).nullish(),
  enrolledDateTime: z.iso.datetime({ offset: true }).nullish(),
})
export async function observe(
  map: Mapping,
  token: string,
  expected: boolean,
  previous?: LabResult,
  http: typeof fetch = fetch,
): Promise<LabResult> {
  const { user, group, device } = map
  const attempt = new Date().toISOString()
  async function source(key: Source, read: () => Promise<string>): Promise<Reading> {
    try {
      return { at: attempt, value: await read() }
    } catch (e) {
      const message = e instanceof Error ? e.message : ''
      const error = [
        'Session expired',
        'Check consent, role and licence',
        'Throttled · retry later',
        'Graph read failed',
        'Incomplete response',
        'Unsafe pagination',
        'Incomplete pagination',
        'Mapping missing',
        'Profile unavailable',
        'Device unavailable',
        'Unknown compliance',
      ].includes(message)
        ? message
        : 'Timeout or invalid response'
      return { ...previous?.sources[key], error }
    }
  }
  function mapped(id?: string) {
    if (!id || !z.guid().safeParse(id).success) throw Error('Mapping missing')
    return id
  }
  const directory = await source('directory', async () => {
    const id = mapped(user)
    const users = await collect("users?$select=id&$filter=id%20eq%20'" + id + "'", token, http)
    if (!users.some((x) => x.id.toLowerCase() === id.toLowerCase()))
      throw Error('Profile unavailable')
    return 'Profile found · Account state unknown'
  })
  const membership = await source('membership', async () => {
    const id = mapped(user),
      g = mapped(group)
    if (directory.error) throw Error('Profile unavailable')
    const members = await collect('groups/' + g + '/members?$select=id', token, http)
    return members.some((x) => x.id.toLowerCase() === id.toLowerCase())
      ? 'Direct member'
      : 'No direct membership'
  })
  const managed = await source('device', async () => {
    const id = mapped(device)
    const devices = await collect(
      'deviceManagement/managedDevices?$select=id,complianceState,lastSyncDateTime,enrolledDateTime',
      token,
      http,
    )
    const row = devices.find((x) => x.id.toLowerCase() === id.toLowerCase())
    if (!row) throw Error('Device unavailable')
    const d = deviceFields.parse(row)
    if (!d.complianceState || d.complianceState === 'unknown') throw Error('Unknown compliance')
    return (
      d.complianceState +
      ' · Last sync ' +
      (d.lastSyncDateTime || 'unknown') +
      ' · Enrolled ' +
      (d.enrolledDateTime || 'unknown')
    )
  })
  return { sources: { directory, membership, device: managed }, expected, attempt }
}
