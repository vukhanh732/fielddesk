import { db } from '../server/store'
import { labConfig, fresh, StoredLab } from '../server/lab'
import { RefreshLab } from './RefreshLab'
import { Badge, Panel } from './Shared'
export default async function Lab() {
  const e = process.env
  const { map, fingerprint } = labConfig(e)
  const result = (await db.lab.findUnique({ where: { key: 'latest' } }))?.data as StoredLab | null
  const checkedAt = new Date().getTime()
  const valid = result?.fingerprint === fingerprint
  return (
    <main>
      <div className="row heading">
        <h1>Microsoft lab</h1>
        <RefreshLab />
      </div>
      <p>
        Local only · Dedicated tenant · {e.LAB_ALIAS || 'Training'} · Delegated read-only adapter
      </p>
      <p>
        Last attempt · {valid ? result.attempt : 'No sync recorded for these mappings'} · Readings
        expire after 15 minutes.
      </p>
      <Panel title="Test mappings" extra={<Badge>{valid ? 'Sync recorded' : 'Pending'}</Badge>}>
        {Object.entries(map).map(([key, id]) =>
          id ? (
            <p key={key}>Mapped {key}</p>
          ) : (
            <p key={key} className="warning">
              Missing {key} mapping
            </p>
          ),
        )}
      </Panel>
      {!valid ? (
        <Panel title="Validation pending">
          <p>
            Configure the authorised test tenant and operator in <code>.env.lab</code>. Run{' '}
            <code>npm run lab:sync</code> locally to read Entra ID, selected group membership and
            Intune.
          </p>
          <p>Refreshing this page only reads the local database.</p>
        </Panel>
      ) : (
        Object.entries(result.sources).map(([key, r]) => {
          const stale = !fresh(r, checkedAt)
          return (
            <section key={key}>
              <h2>
                {key === 'membership'
                  ? 'Selected group membership'
                  : key === 'directory'
                    ? 'Entra ID'
                    : 'Intune'}
              </h2>
              <p className={stale ? 'warning' : ''}>
                {r.error ? 'Failed · ' + r.error : stale ? 'Stale' : 'Confirmed'} · Last success{' '}
                {r.at || 'Never'}
              </p>
              <p>
                {stale ? 'Stale or unknown · ' : ''}
                {r.value || 'Unknown'}
              </p>
              {key === 'membership' && (
                <p>
                  Expected {result.expected ? 'present' : 'absent'} ·{' '}
                  {stale
                    ? 'Unknown'
                    : (r.value === 'Direct member') === result.expected
                      ? 'Matches'
                      : 'Mismatch'}
                </p>
              )}
            </section>
          )
        })
      )}
    </main>
  )
}
