'use client'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowUpRight, Monitor, ShieldCheck, UsersRound, ScanLine } from 'lucide-react'
import { registerSample } from './registerSample'
import { Brand } from './Art'
import type { State } from '../domain/work'

const LaptopScene = dynamic(() => import('./LaptopScene'), { ssr: false })
type Snapshot = {
  org: string
  orgs: { id: string; name: string }[]
  devices: { id: string; asset_id: string }[]
  cases: { device_id: string; id: string; code: string; status: string; title: string }[]
}
let checking: Promise<Snapshot> | undefined
function useSecurity() {
  const [state, set] = useState<Snapshot | null>()
  useEffect(() => {
    const refresh = () => {
      checking ??= fetch('/api/v1/demo/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
        .then((r) => {
          if (!r.ok) throw Error()
          return fetch('/api/v1/findings', { cache: 'no-store' })
        })
        .then((r) => {
          if (!r.ok) throw Error()
          return r.json()
        })
        .finally(() => {
          checking = undefined
        })
      checking.then(set).catch(() => set(null))
    }
    refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('pageshow', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pageshow', refresh)
    }
  }, [])
  return state
}
function finding(data: Snapshot | null | undefined, tag: string) {
  const active = data?.orgs.find((o) => o.id === data.org)?.name === 'Saltbush Studio'
  const asset = data?.devices.find((x) => x.asset_id === tag)
  const match = active && data?.cases.find((c) => c.device_id === asset?.id)
  return { active, asset, match }
}
export function SecurityLink({ tag }: { tag: string }) {
  const data = useSecurity()
  const { active, asset, match } = finding(data, tag)
  const hint =
    data === undefined
      ? 'Checking…'
      : !data
        ? 'Service unavailable'
        : !active
          ? 'Switch to Saltbush Studio'
          : !asset
            ? 'No security inventory'
            : 'Review inventory'
  return (
    <a
      className="caseLink"
      href={
        match
          ? '/security/findings/' + match.id
          : asset
            ? '/security/devices/' + asset.id
            : '/security/findings'
      }
    >
      <ShieldCheck size={19} />
      <span>
        {match ? match.title.split(' on ')[0] : 'Endpoint security'}
        <small>{match ? match.code + ' · ' + match.status : hint}</small>
      </span>
      <ArrowUpRight size={16} />
    </a>
  )
}

function Machine() {
  return (
    <svg
      className="machine"
      viewBox="0 0 600 440"
      role="img"
      aria-label="Exploded drawing of a laptop with its screen, keyboard and chassis"
    >
      <defs>
        <pattern id="lines" width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 6L6 0" stroke="#9cacfe" strokeWidth=".8" />
        </pattern>
        <g id="base">
          <path d="M85 250 357 190 523 272 248 343Z" fill="#f4f5ff" />
          <path d="M85 250v10l163 94 275-72v-10l-275 71z" fill="#9bacff" />
          <path d="m248 343 275-71v10l-275 72Z" fill="#172a7f" />
        </g>
      </defs>
      <g stroke="#273eaf" strokeWidth="1.65" strokeLinejoin="round">
        <path fill="url(#lines)" stroke="none" d="m69 329 270-61 192 92-278 75z" />
        <use href="#base" y="61" />
        <path d="M98 255v55m414-36v60M246 346v59M353 187v66" strokeDasharray="4 4" fill="none" />
        <g className="keyboard">
          <use href="#base" />
          <g transform="matrix(1 -.23 1 .534 127 249)" fill="white" strokeWidth="1.1">
            {Array.from({ length: 6 }, (_, y) =>
              Array.from({ length: 14 }, (_, x) => (
                <rect
                  key={y * 14 + x}
                  x={x * 16}
                  y={y * 15}
                  width="13"
                  height="12"
                  rx="2"
                  fill={x === 13 && y === 3 ? '#ff6539' : '#dae2ff'}
                />
              )),
            )}
            <rect x="70" y="98" width="84" height="35" rx="3" fill="url(#lines)" />
          </g>
        </g>
        <g className="screen">
          <path d="M87 224 54 62 333 13l27 153z" fill="#1b3399" />
          <path d="M94 228 61 66 340 17l27 153z" fill="#ffffff" />
          <path d="M104 214 76 76 330 31l24 128z" fill="#2749df" />
          <g transform="matrix(1 -.196 .18 1 101 96)" stroke="none">
            <path d="M0 0h75v13H0zm0 21h43v13H0zm0 21h14v28H0z" fill="#f4f6ff" />
            {Array.from({ length: 14 }, (_, i) => (
              <path
                key={i}
                d={'M' + (87 + i * 9) + ' 84 q42 -44 0 -84'}
                stroke="#abbfff"
                strokeWidth="1.6"
                fill="none"
              />
            ))}
            <circle cx="176" cy="36" r="14" fill="#ff764d" />
          </g>
        </g>
        <g fill="none" strokeDasharray="4 4">
          <path d="M95 228v20m272-78v24" />
        </g>
        <path d="M335 111h97l25-25h101M188 364H82l-21 21H22" fill="none" />
        <g fill="#ff693b" stroke="white" strokeWidth="2">
          <circle cx="335" cy="111" r="5" />
          <circle cx="188" cy="364" r="5" />
        </g>
      </g>
      <g fontSize="13" fill="#1d369a" fontFamily="monospace">
        <text x="460" y="78">
          Windows 11
        </text>
        <text x="25" y="405">
          SB-LT-014
        </text>
      </g>
    </svg>
  )
}
// The security workbench is a separate Vite document served behind the same origin.
export function SecurityPage({
  children,
  className,
  path = 'findings',
}: {
  children: React.ReactNode
  className?: string
  path?: 'about' | 'findings'
}) {
  return (
    <a className={className} href={'/security/' + path}>
      {children}
    </a>
  )
}
function QuickCheck() {
  const [result, setResult] = useState('')
  const [busy, setBusy] = useState(false)
  async function check() {
    setBusy(true)
    try {
      const { review } = await import('./fileTools')
      const action = review('devices.csv', registerSample).actions.find(
        (tool) => tool.name === 'Check asset IDs',
      )
      if (!action) throw Error()
      setResult(action.run())
    } catch {
      setResult('Unable to load this check. Open File tools to try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="quickCheck">
      <button
        type="button"
        disabled={busy}
        aria-expanded={!!result}
        aria-controls="quick-result"
        onClick={() => (result ? setResult('') : void check())}
      >
        <ScanLine size={19} />
        {busy ? 'Reading sample…' : result ? 'Close sample' : 'Check a sample CSV'}{' '}
        <span>{result ? '−' : '+'}</span>
      </button>
      <div id="quick-result" aria-live="polite">
        {result && (
          <div className="sampleResult">
            <strong>{result.split('\n')[0]}</strong>
            {result.includes('SB-LT-014') && (
              <p>
                SB-LT-014 appears twice, once as <b>Issued</b> and once as <b>Available</b>. Check
                custody before handing it out.
              </p>
            )}
            <Link href="/tools">Open file tools ↗</Link>
          </div>
        )}
      </div>
    </div>
  )
}
export function Home() {
  const [state, set] = useState<State>()
  useEffect(() => {
    fetch('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
      .then((r) => r.json())
      .then((d) => set(d.state))
      .catch(() => set(undefined))
  }, [])
  const { match } = finding(useSecurity(), 'SB-LT-014')
  const device = state?.devices.find((d) => d.tag === 'SB-LT-014')
  const assignment = state?.custody.find((a) => a.tag === device?.tag && !a.ended)
  const ticket = state?.tickets.find((t) => t.id === state.featured)
  const person = state?.people.find((p) => p.id === ticket?.person)
  return (
    <main className="field">
      <header>
        <Brand />
        <nav>
          <Link href="/today">Service desk</Link>
          <SecurityPage>Security</SecurityPage>
          <Link href="/tools">Tools</Link>
          <a href="#about">About</a>
        </nav>
        <span>Portfolio demo · Vu Luu</span>
      </header>
      <div className="folio">
        <div className="note">
          <div className="location">
            <ScanLine size={20} /> IT support &amp; endpoint security
          </div>
          <h1>
            Issue the laptop.
            <br />
            <span>Verify the fix.</span>
          </h1>
          <p>
            Ava’s new laptop needs a software update. Follow the handover from IT support to a
            verified security fix.
          </p>
          <div className="starts">
            <Link className="go" href="/today">
              Service desk <ArrowUpRight size={18} />
            </Link>
            <SecurityPage className="go riskStart">
              Security <ArrowUpRight size={18} />
            </SecurityPage>
          </div>
          <QuickCheck />
        </div>
        <div className="draft">
          <div className="render">
            <Machine />
            <LaptopScene status={match ? match.code + ' · ' + match.status : 'Device review'} />
          </div>
          <div className="caption">
            <span>{device?.model || 'Dell Latitude 5440'}</span>
            <span>{device?.state || 'Asset record'}</span>
          </div>
        </div>
      </div>
      <div className="register">
        <Link href="/devices/SB-LT-014">
          <Monitor />
          <span>
            Device custody
            <small>
              {assignment
                ? state?.people.find((p) => p.id === assignment.employee)?.name
                : 'SB-LT-014'}{' '}
              · {device?.state || 'View record'}
            </small>
          </span>
          <ArrowUpRight />
        </Link>
        <SecurityLink tag="SB-LT-014" />
        <a href={'/requests/' + (ticket?.linked || ticket?.id || 'DF-1042') + '?tour=1'}>
          <UsersRound />
          <span>
            Staff access
            <small>
              {person?.name || 'Ava Nguyen'} · {ticket?.linked ? 'Departure' : 'Onboarding'}
            </small>
          </span>
          <ArrowUpRight />
        </a>
      </div>
      <section id="about" aria-labelledby="about-title">
        <div>
          <span className="location">About the project</span>
          <h2 id="about-title">Who has the laptop? Did the fix work?</h2>
          <p>
            I’m Vu Luu. I linked laptop handovers to security cases by asset tag. Analysts can see
            who received a device and check a fresh inventory sample before closing the case.
          </p>
          <h3>File tools for technicians</h3>
          <p>
            I adapted JellyKit’s drag-and-drop workflow to recommend checks based on the file. Find
            duplicate asset IDs, review inventory age or extract log errors. Files stay in the
            browser.
          </p>
          <div className="aboutLinks">
            <Link href="/tools">
              Try the samples <ArrowUpRight size={16} />
            </Link>
            <a href="https://security-vu.netlify.app/">
              View Vu’s portfolio <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
        <div>
          <h3>Recruiter walkthrough</h3>
          <ol>
            <li>
              <a href={'/requests/' + (ticket?.linked || ticket?.id || 'DF-1042') + '?tour=1'}>
                Assign Ava’s laptop
              </a>
              . Reserve SB-LT-014 and record the handover. Her name appears on the linked security
              case.
            </li>
            <li>
              <a href={match ? '/security/findings/' + match.id : '/security/findings'}>
                Investigate EG-1042
              </a>
              . Start work and record the simulated Papertrail Reader update to 4.9.1.
            </li>
            <li>
              <strong>Verify the result.</strong> Choose a fresh inventory sample, check the
              evidence and close the case. Follow Device custody to see the verified status.
            </li>
          </ol>
          <p>
            Next.js and FastAPI link the records by asset tag. Playwright tests the full handover.
            Inventory samples simulate evidence from a device. The demo never installs software.
          </p>
        </div>
      </section>
      <footer>
        Fictional records · Microsoft services simulated{' '}
        <SecurityPage path="about">How verification works</SecurityPage>
      </footer>
    </main>
  )
}
