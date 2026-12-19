import { Home } from '../../features/Field'
import { notFound } from 'next/navigation'
import { headers } from 'next/headers'
import Workspace from '../../features/Workspace'
export default async function Page({ params }: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await params
  if (process.env.DESKFLOW_MODE === 'lab') {
    if (path.join('/') !== 'lab' || (await headers()).get('host') !== 'localhost:3100') notFound()
    const Lab = (await import('../../features/Lab')).default
    return <Lab />
  }
  if (!path.length) return <Home />
  if (
    !['today', 'people', 'requests', 'devices', 'activity'].includes(path[0]) ||
    path.length > 2 ||
    (path.length === 2 && ['activity', 'today'].includes(path[0]))
  )
    notFound()
  return <Workspace path={path} />
}
