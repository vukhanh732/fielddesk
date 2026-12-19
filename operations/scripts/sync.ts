import { PublicClientApplication } from '@azure/msal-node'
import { PrismaClient, Prisma } from '@prisma/client'
import { z } from 'zod'
import { delegatedScopes, labConfig, pendingSync, StoredLab } from '../src/server/lab'
import { observe } from '../src/integrations/graph'
const db = new PrismaClient()
async function sync() {
  const env = process.env
  const { map, fingerprint } = labConfig(env)
  const tenant = z.guid().parse(env.LAB_TENANT),
    operator = z.guid().parse(env.LAB_OPERATOR),
    clientId = z.guid().parse(env.LAB_CLIENT)
  const expected = z.enum(['present', 'absent']).parse(env.LAB_EXPECTED) === 'present'
  const prior = (await db.lab.findUnique({ where: { key: 'latest' } }))?.data as
    StoredLab | undefined
  const pending = pendingSync(fingerprint, expected, prior)
  await db.lab.upsert({
    where: { key: 'latest' },
    create: { key: 'latest', data: pending },
    update: { data: pending },
  })
  const app = new PublicClientApplication({
    auth: {
      clientId,
      authority: 'https://login.microsoftonline.com/' + tenant,
    },
  })
  const auth = await app.acquireTokenByDeviceCode({
    scopes: delegatedScopes(map),
    deviceCodeCallback: (info) => process.stdout.write(info.message + '\n'),
  })
  if (
    !auth ||
    auth.tenantId.toLowerCase() !== tenant.toLowerCase() ||
    auth.account?.localAccountId.toLowerCase() !== operator.toLowerCase()
  )
    throw Error()
  const result = await observe(
    map,
    auth.accessToken,
    expected,
    prior?.fingerprint === fingerprint ? prior : undefined,
  )
  const data = { ...result, fingerprint } as Prisma.InputJsonObject
  // An older device-code session must never replace a newer operator's result.
  const saved = await db.lab.updateMany({
    where: { key: 'latest', data: { path: ['attempt'], equals: pending.attempt } },
    data: { data },
  })
  if (!saved.count) throw Error()
  console.log('Read complete. Review individual sources at http://localhost:3100/lab')
  if (Object.values(result.sources).some((x) => x.error)) process.exitCode = 1
}
sync()
  .catch(() => {
    console.error(
      'Sync failed. Check local lab settings, consent and delegated test sign-in. Previous readings have not been refreshed.',
    )
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
