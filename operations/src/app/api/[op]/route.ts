import { NextRequest, NextResponse } from 'next/server'
import { create, load, execute, db } from '../../../server/store'
import { command } from '../../../domain/work'
import { report } from '../../../server/report'
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })
const lab = process.env.DESKFLOW_MODE === 'lab'
export async function GET(r: NextRequest) {
  const op = r.nextUrl.pathname.split('/').pop()
  if (op === 'health') {
    await db.$queryRaw`SELECT 1`
    return Response.json({ ok: true })
  }
  if (lab) return fail('PRIVATE', 404)
  if (op !== 'report') return fail('NOT_FOUND', 404)
  try {
    const { state } = await load(r.cookies.get('desk')?.value || '')
    return new Response(
      new Uint8Array(await report(state, r.nextUrl.searchParams.get('id') || '')),
      {
        headers: {
          'Content-Type': 'application/pdf',
          'Cache-Control': 'private, no-store',
          'Content-Disposition': 'attachment; filename=DeskFlow.pdf',
        },
      },
    )
  } catch {
    return fail('NOT_FOUND', 404)
  }
}
let starts: number[] = []
export async function POST(r: NextRequest) {
  if (
    lab ||
    r.headers.get('origin') !== process.env.APP_ORIGIN ||
    r.headers.get('content-type') !== 'application/json'
  )
    return fail('FORBIDDEN', 403)
  if (!r.headers.has('content-length') || Number(r.headers.get('content-length')) > 4096)
    return fail('SIZE', 413)
  let token = r.cookies.get('desk')?.value || ''
  try {
    if (r.nextUrl.pathname === '/api/session') {
      if (token) {
        try {
          return Response.json(await load(token))
        } catch (e) {
          if (!(e instanceof Error && e.message === 'SESSION_EXPIRED')) throw e
        }
      }
      starts = starts.filter((n) => n > Date.now() - 60000)
      if (starts.length >= 80) return fail('BUSY', 429)
      starts.push(Date.now())
      await db.sandbox.deleteMany({ where: { expires: { lt: new Date() } } })
      token = await create()
      const res = NextResponse.json(await load(token))
      res.cookies.set('desk', token, {
        httpOnly: true,
        sameSite: 'strict',
        secure: process.env.APP_ORIGIN?.startsWith('https:'),
        maxAge: 86400,
        path: '/',
      })
      return res
    }
    if (r.nextUrl.pathname !== '/api/command') return fail('NOT_FOUND', 404)
    return Response.json(await execute(token, command.parse(await r.json())))
  } catch (e) {
    const msg = e instanceof Error ? e.message : ''
    return fail(
      /^[A-Z_]+$/.test(msg)
        ? msg
        : (e as { code?: string }).code === 'P2034'
          ? 'CONFLICT'
          : 'INVALID_INPUT',
      409,
    )
  }
}
