import Link from 'next/link'
export function Brand() {
  return (
    <Link href="/" className="brand">
      <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden>
        <rect width="36" height="36" rx="4" fill="#243ed5" />
        <path fill="white" d="M9 9h13a6 6 0 016 6H15a6 6 0 01-6-6Zm0 9h18a6 6 0 01-6 6h-5v4H9z" />
      </svg>
      Fielddesk
    </Link>
  )
}
export function Laptop({ tag }: { tag: string }) {
  return (
    <svg className="laptop" viewBox="0 0 210 135" aria-label={'Laptop ' + tag} role="img">
      <ellipse cx="104" cy="119" rx="96" ry="8" fill="#e1e9e3" />
      <g stroke="#233987" strokeWidth="2" strokeLinejoin="round">
        <rect x="32" y="10" width="146" height="95" rx="7" fill="#fff" />
        <rect x="38" y="16" width="134" height="82" rx="3" fill="#e2e8ff" />
        <path d="M39 82Q89 88 114 52T171 24V97H39" fill="#9cb5ff" stroke="none" />
        <path d="M64 97Q102 95 129 66T171 46V97" fill="#586dea" stroke="none" />
        <path d="M8 114l24-10h146l24 10q0 6-7 6H15q-7 0-7-6" fill="#f7faf8" />
        <path d="M9 114h192m-115-6h38" />
        <rect x="96" y="69" width="80" height="24" rx="4" fill="white" />
      </g>
      <text x="136" y="85" fontSize="12" textAnchor="middle" fontFamily="monospace" fill="#183d31">
        {tag}
      </text>
    </svg>
  )
}
export function Avatar({ name }: { name: string }) {
  return name === 'Ava Nguyen' ? (
    <svg width="68" height="68" viewBox="0 0 64 64" aria-hidden>
      <circle cx="32" cy="32" r="32" fill="#f7ddbd" />
      <path fill="#302d2a" d="M11 55C20 45 6 9 32 9S45 44 54 55Q32 73 11 55" />
      <path fill="#26745a" d="M10 55Q32 35 54 55Q33 73 10 55" />
      <path fill="#eaa77d" d="M27 37h10v12q-6 6-10 0" />
      <path fill="#ffc297" d="M19 28Q29 26 35 16Q38 25 45 27Q45 44 32 44T19 28" />
      <circle cx="26" cy="30" r="1.3" />
      <circle cx="38" cy="30" r="1.3" />
      <path stroke="#7d3931" fill="none" d="M29 36q3 3 6 0" />
    </svg>
  ) : (
    <b className="avatar">{name.split(' ').map((x) => x[0])}</b>
  )
}
