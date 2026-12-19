'use client'
export default function ErrorBoundary({ reset }: { reset: () => void }) {
  return (
    <main>
      <h1>Workspace unavailable</h1>
      <p>
        Check your local connection and try again. Review the latest activity before resubmitting a
        change.
      </p>
      <button onClick={() => reset()}>Try again</button>
    </main>
  )
}
