import { PrismaClient, Prisma } from '@prisma/client'
import { randomBytes, createHash } from 'node:crypto'
import { seed, State, Input, requireRule } from '../domain/work'
import { apply } from '../domain/transition'
const g = globalThis as typeof globalThis & { desk?: PrismaClient }
export const db = (g.desk ??= new PrismaClient())
export const digest = (token: string) => createHash('sha256').update(token).digest('hex')
function json(s: State) {
  const { custody, ...data } = s
  void custody
  return data as Prisma.InputJsonObject
}
export async function create() {
  const s = seed(),
    token = randomBytes(32).toString('hex')
  await db.sandbox.create({
    data: {
      token: digest(token),
      expires: new Date(Date.now() + 86400000),
      data: json(s),
      custody: {
        create: s.custody.map(({ id, ...x }) => {
          void id
          return x
        }),
      },
    },
  })
  return token
}
export async function load(
  token: string,
  tx?: Prisma.TransactionClient,
): Promise<{ version: number; state: State }> {
  if (!tx) return db.$transaction((conn) => load(token, conn), { isolationLevel: 'RepeatableRead' })
  const row = await tx.sandbox.findUnique({
    where: { token: digest(token), expires: { gt: new Date() } },
    include: { custody: { omit: { sandbox: true }, orderBy: { reserved: 'desc' } } },
  })
  requireRule(row, 'SESSION_EXPIRED')
  return {
    version: row.version,
    state: { ...(row.data as object), custody: JSON.parse(JSON.stringify(row.custody)) } as State,
  }
}
export async function execute(token: string, input: Input) {
  return db.$transaction(
    async (tx) => {
      const { state, version } = await load(token, tx)
      requireRule(version === input.version, 'CONFLICT')
      requireRule(version < 1500, 'WORKSPACE_FULL')
      const before = new Map(state.custody.map((c) => [c.id, JSON.stringify(c)]))
      const redirect = apply(state, input)
      const saved = await tx.sandbox.updateMany({
        where: { token: digest(token), version },
        data: { data: json(state), version: { increment: 1 } },
      })
      requireRule(saved.count, 'CONFLICT')
      const { id: sandbox } = await tx.sandbox.findUniqueOrThrow({
        where: { token: digest(token) },
      })
      for (const c of state.custody) {
        if (!before.has(c.id)) await tx.assignment.create({ data: { ...c, sandbox } })
        else if (before.get(c.id) !== JSON.stringify(c))
          await tx.assignment.update({
            where: { id: c.id, sandbox },
            data: { issued: c.issued, ended: c.ended, condition: c.condition },
          })
      }
      return { state, version: version + 1, redirect }
    },
    { isolationLevel: 'RepeatableRead' },
  )
}
