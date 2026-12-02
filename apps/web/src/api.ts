import { useEffect, useState } from 'react'

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch('/api' + path, options)
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { message?: string } | null
    throw new Error(body?.message ?? 'The API returned an error')
  }
  return (response.status === 204 ? undefined : await response.json()) as T
}

export function submit<T>(path: string, method: 'POST' | 'PUT', payload: object) {
  return api<T>(path, {
    method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
  })
}

export function useResource<T>(path: string, version: number) {
  const [state, setState] = useState<{ path: string; data?: T; failed?: boolean }>()
  useEffect(() => {
    const request = new AbortController()
    api<T>(path, { signal: request.signal }).then(
      (data) => { if (!request.signal.aborted) setState({ path, data }) },
      () => { if (!request.signal.aborted) setState({ path, failed: true }) },
    )
    return () => request.abort()
  }, [path, version])
  return state?.path === path ? state : undefined
}

export function currency(cents: number): string {
  const amount = BigInt(cents)
  const magnitude = amount < 0n ? -amount : amount
  return (amount < 0n ? '−$' : '$') + magnitude / 100n + '.' + String(magnitude % 100n).padStart(2, '0')
}
