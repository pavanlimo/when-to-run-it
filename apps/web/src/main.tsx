import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Health } from '@when-to-run-it/shared'
import './style.css'

function App() {
  const [status, setStatus] = useState('Checking API…')

  useEffect(() => {
    const request = new AbortController()
    async function checkHealth() {
      try {
        const response = await fetch('/api/health', { signal: request.signal })
        if (!response.ok) throw new Error('Health request failed')
        const health: Health = await response.json()
        setStatus(health.status === 'ok' ? 'API connected' : 'API unavailable')
      } catch {
        if (!request.signal.aborted) setStatus('API unavailable')
      }
    }
    void checkHealth()
    return () => request.abort()
  }, [])

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-4xl font-semibold tracking-tight">When To Run It</h1>
      <p className="mt-4 text-slate-700">Household appliance scheduler</p>
      <p className="mt-8 border-t border-slate-200 pt-4 text-sm text-slate-700" role="status">
        {status}
      </p>
    </main>
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing application root')
createRoot(root).render(<StrictMode><App /></StrictMode>)
