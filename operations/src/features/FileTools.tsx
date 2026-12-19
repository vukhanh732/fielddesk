'use client'
import { registerSample } from './registerSample'
import { useRef, useState, useEffect, useEffectEvent } from 'react'
import { ArrowRight, FileUp, FileText, FileJson, Table2, LockKeyhole, Download } from 'lucide-react'
import { review, formatByteSize, limit, type Review, type Action } from './fileTools'

const examples = [
  {
    title: 'Laptop inventory',
    file: 'SB-LT-014.json',
    icon: FileJson,
    sample: () =>
      JSON.stringify({
        asset_id: 'SB-LT-014',
        collected_at: new Date(Date.now() - 26 * 3600000).toISOString(),
        software: [{ product_id: 'papertrail-reader', version: '4.9.1' }],
      }),
  },
  {
    title: 'Asset register',
    file: 'devices.csv',
    icon: Table2,
    sample: () => registerSample,
  },
  {
    title: 'Support log',
    file: 'sync.log',
    icon: FileText,
    sample: () =>
      '09:00 INFO Sync started\n09:01 WARN Retry for ava@example.com\n09:02 ERROR No response from 192.0.2.41',
  },
]

export default function FileTools() {
  const picker = useRef<HTMLInputElement>(null)
  const version = useRef(0)
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)
  const [file, setFile] = useState<{ name: string; size: number; review: Review } | null>(null)
  const [output, setOutput] = useState<{ action: Action; text: string } | null>(null)
  const [message, setMessage] = useState('')
  function clear() {
    version.current++
    setMessage('')
    setFile(null)
    setOutput(null)
    setBusy(false)
  }
  async function read(files: File[]) {
    clear()
    const id = version.current
    if (files.length !== 1) return setMessage('Choose one file at a time.')
    const source = files[0]
    if (source.size > limit) return setMessage('Choose a file up to 512 KB.')
    if (!/\.(json|csv|tsv|txt|log)$/i.test(source.name))
      return setMessage('Choose a JSON, CSV, TSV, TXT or LOG file.')
    setBusy(true)
    try {
      const bytes = await source.arrayBuffer()
      if (id !== version.current) return
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      setFile({ name: source.name, size: source.size, review: review(source.name, text) })
    } catch (e) {
      if (id === version.current)
        setMessage(
          e instanceof TypeError || e instanceof DOMException
            ? 'Choose a readable UTF-8 text file.'
            : e instanceof Error
              ? e.message
              : 'Cannot read this file.',
        )
    } finally {
      if (id === version.current) setBusy(false)
    }
  }
  const readDrop = useEffectEvent(read)
  useEffect(() => {
    function over(e: DragEvent) {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault()
        setDrag(true)
      }
    }
    function exit(e: DragEvent) {
      if (!e.relatedTarget) setDrag(false)
    }
    function drop(e: DragEvent) {
      if (!e.dataTransfer?.types.includes('Files')) return
      e.preventDefault()
      setDrag(false)
      void readDrop(Array.from(e.dataTransfer.files))
    }
    window.addEventListener('dragover', over)
    window.addEventListener('dragleave', exit)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragover', over)
      window.removeEventListener('dragleave', exit)
      window.removeEventListener('drop', drop)
    }
  }, [])
  function run(action: Action) {
    setMessage('')
    try {
      setOutput({ action, text: action.run() })
    } catch {
      setOutput(null)
      setMessage('Could not format this document. Try a smaller or less nested file.')
    }
  }
  function download() {
    if (!output) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([output.text], { type: 'text/plain;charset=utf-8' }))
    a.download =
      'fielddesk-' +
      output.action.name.toLowerCase().replaceAll(' ', '-') +
      '.' +
      output.action.extension
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <>
      <div className="benchHead">
        <h1>File tools</h1>
        <span>
          <LockKeyhole size={16} /> Files stay in this tab
        </span>
      </div>
      <p>Drop a file to see which checks fit. Nothing is uploaded or added to a ticket.</p>
      <div className="benchColumns">
        <div>
          <input
            ref={picker}
            type="file"
            hidden
            accept=".csv,.tsv,.json,.log,.txt"
            aria-label="Select file"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? [])
              e.target.value = ''
              if (files.length) void read(files)
            }}
          />
          <button
            className={'dropSheet' + (drag ? ' dragging' : '')}
            onClick={() => picker.current?.click()}
          >
            <FileUp size={40} strokeWidth={1.4} />
            <strong>
              {drag
                ? 'Release to inspect'
                : busy
                  ? 'Reading…'
                  : file
                    ? 'Choose another file'
                    : 'Drop a file or browse'}
            </strong>
            <small>JSON, CSV, TSV, TXT or LOG · 512 KB max</small>
          </button>
          <h2>Try a sample</h2>
          {examples.map(({ title, file, icon: Icon, sample }) => (
            <button
              key={file}
              className="exampleRow"
              onClick={() => void read([new File([sample()], file)])}
            >
              <Icon size={20} />
              {title}
              <small>{file.split('.')[1]}</small>
            </button>
          ))}
        </div>
        <div className="suggestions">
          <div aria-live="polite">
            {message && <p role="alert">{message}</p>}
            {file ? (
              <>
                <div className="fileRow">
                  <strong>{file.name}</strong>
                  <button onClick={clear}>Clear</button>
                </div>
                <p>
                  {formatByteSize(file.size)} · {file.review.summary}
                </p>
              </>
            ) : (
              <>
                <h2>Recommended tools</h2>
                <p>Choose a file or a sample to get started.</p>
              </>
            )}
          </div>
          {!file ? (
            <dl>
              <dt>Inventory JSON</dt>
              <dd>Check collection age and list installed software.</dd>
              <dt>Spreadsheet exports</dt>
              <dd>Spot repeated asset tags or convert a table to JSON.</dd>
              <dt>Support logs</dt>
              <dd>Extract error lines or mask emails and IPv4 addresses.</dd>
            </dl>
          ) : (
            <>
              <h2>Recommended tools</h2>
              {file.review.actions.map((action) => (
                <button
                  className="actionRow"
                  aria-pressed={action === output?.action}
                  key={action.name}
                  onClick={() => run(action)}
                >
                  <span>
                    {action.name}
                    <small>{action.reason}</small>
                  </span>
                  <ArrowRight size={18} />
                </button>
              ))}
            </>
          )}
          {output && (
            <div className="fileOutput">
              <div className="fileRow">
                <h2>Result</h2>
                <button onClick={download}>
                  <Download size={16} />
                  Download
                </button>
              </div>
              <pre aria-live="polite">{output.text.slice(0, 5000)}</pre>
              {output.text.length > 5000 && (
                <small>Preview shortened. Download for the full result.</small>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
