import Link from 'next/link'
import { SecurityPage } from '../../features/Field'
import { notFound } from 'next/navigation'
import { Brand } from '../../features/Art'
import FileTools from '../../features/FileTools'
import './tools.css'

export const metadata = { title: 'File tools | Fielddesk' }
export default function Page() {
  if (process.env.DESKFLOW_MODE === 'lab') notFound()
  return (
    <main className="filebench">
      <header>
        <Brand />
        <nav>
          <Link href="/today">Service desk</Link>
          <SecurityPage>Security</SecurityPage>
        </nav>
      </header>
      <FileTools />
      <footer>
        Based on <a href="https://github.com/jellykitsite/jellykitsite.github.io">JellyKit</a> ·{' '}
        <a href="/jellykit-license.txt">MIT licence</a>
      </footer>
    </main>
  )
}
