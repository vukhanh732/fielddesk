import { test } from 'node:test'
import assert from 'node:assert/strict'
import { review } from '../src/features/fileTools'

test('TSV dispatch checks case-insensitive identifiers without changing source values', () => {
  const table = review('register.TSV', '\uFEFFSerial Number\tModel\na01\tX\nA01\tY')
  assert.match(table.actions[0].run(), /repeats record 1/)
  assert.equal(JSON.parse(table.actions[1].run())[0]['Serial Number'], 'a01')
  assert.throws(() => review('bad.csv', 'id,id\n1,2'), /unique/)
})

test('file recommendations follow the structure of the content', () => {
  assert.deepEqual(
    review('app.json', '{"status":1}').actions.map((a) => a.name),
    ['Format JSON'],
  )
  assert.equal(
    review('anything.txt', '[12:00] ERROR sync').actions[1].run(),
    '1  [12:00] ERROR sync',
  )
  assert.equal(review('people.csv', 'name,team\nAva,IT').actions.length, 1)
  assert.throws(() => review('deep.json', '['.repeat(41) + ']'.repeat(41)), /nesting/)
})

test('future and missing timestamps never count as fresh inventory', () => {
  const sample = { asset_id: 'demo', software: [] }
  const report = (collected_at?: string) =>
    review('test.json', JSON.stringify({ ...sample, collected_at })).actions[0].run()
  assert.match(report(), /Missing or invalid/)
  assert.match(report('2099-03-02T00:00:00Z'), /Future/)
  assert.match(report(new Date().toISOString()), /Within 24 hours/)
})
