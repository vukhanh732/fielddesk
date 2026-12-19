export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.DESKFLOW_MODE !== 'lab') {
    const { purgeExpired } = await import('./server/maintenance')
    setInterval(() => {
      purgeExpired().catch(() => console.error('Expired workspace cleanup failed'))
    }, 3600000).unref()
  }
}
