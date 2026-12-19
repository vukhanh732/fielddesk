import test from 'node:test'
import assert from 'node:assert/strict'
import { PrismaClient } from '@prisma/client'
import { randomUUID } from 'node:crypto'
const db = new PrismaClient()
test('only one technician wins a concurrent reservation', async () => {
  const { id: sandbox } = await db.sandbox.create({
    data: { token: randomUUID(), expires: new Date(), data: {} },
  })
  const results = await Promise.allSettled(
    ['Ava', 'Sam'].map((employee) =>
      db.$transaction((tx) => tx.assignment.create({ data: { employee, sandbox, tag: '014' } })),
    ),
  )
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
  assert.equal(results.find((r) => r.status === 'rejected')?.reason.code, 'P2002')
})
import { create, load, execute, digest } from '../src/server/store'
test('duplicate commands, expiry and sandbox isolation', async () => {
  const token = await create(),
    second = await create()
  const input = { action: 'Reserve', ticket: 'DF-1042', tag: 'SB-LT-014', version: 0 } as const
  const results = await Promise.allSettled([execute(token, input), execute(token, input)])
  assert.equal(results.filter((x) => x.status === 'fulfilled').length, 1)
  assert.equal((await load(token)).state.events.filter((e) => e.tag === input.tag).length, 1)
  await assert.rejects(execute(token, input), /CONFLICT/)
  assert.equal((await load(second)).state.devices[13].state, 'Available')
  await execute(second, input)
  await db.sandbox.update({ where: { token: digest(token) }, data: { expires: new Date(0) } })
  await assert.rejects(load(token), /SESSION_EXPIRED/)
  assert.equal((await load(second)).version, 1)
})
