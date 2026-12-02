import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { aucklandTimestamp, compareAucklandInstants, tomorrow } from '@when-to-run-it/engine'
import type { Appliance, Health, Plan, PlanSlot, Savings, UnschedulableReason } from '@when-to-run-it/shared'
import { api, currency, useResource } from './api.ts'
import { ApplianceForm, RunForm } from './forms.tsx'
import './style.css'

const reasons: Record<UnschedulableReason, string> = {
  'no-window': 'No window meets the scheduling constraints',
  'price-missing': 'Electricity price data is missing',
  'weather-missing': 'Weather data is missing',
}

function App() {
  const [date, setDate] = useState(() => tomorrow(Date.now()))
  const [month, setMonth] = useState(() => aucklandTimestamp(Date.now()).slice(0, 7))
  const [planVersion, setPlanVersion] = useState(0)
  const [applianceVersion, setApplianceVersion] = useState(0)
  const [savingsVersion, setSavingsVersion] = useState(0)
  const [editing, setEditing] = useState<Appliance>()
  const [runSlot, setRunSlot] = useState<PlanSlot>()
  const [refreshing, setRefreshing] = useState(false)
  const [refreshFailed, setRefreshFailed] = useState(false)

  const health = useResource<Health>('/health', 0)
  const appliances = useResource<Appliance[]>('/appliances', applianceVersion)
  const plan = useResource<Plan>('/plan?date=' + encodeURIComponent(date), planVersion)
  const savings = useResource<Savings>('/savings?month=' + encodeURIComponent(month), savingsVersion)
  const applianceName = (id: string) => appliances?.data?.find((item) => item.id === id)?.name ?? id

  function applianceSaved() {
    setApplianceVersion((version) => version + 1)
    setPlanVersion((version) => version + 1)
  }

  async function refresh() {
    setRefreshFailed(false)
    setRefreshing(true)
    try {
      await api<Plan>('/plan/refresh?date=' + encodeURIComponent(date), { method: 'POST' })
      setPlanVersion((version) => version + 1)
    } catch {
      setRefreshFailed(true)
    } finally {
      setRefreshing(false)
    }
  }

  const schedule = plan?.data
  const slots = schedule?.slots.toSorted((a, b) => compareAucklandInstants(a.start, b.start)) ?? []
  const balance = savings?.data

  return (
    <main>
      <header className="header">
        <div><h1>When To Run It</h1><p>Household appliance scheduler</p></div>
        <p className="connection" role="status" aria-label="API connection">
          {health?.data?.status === 'ok' ? 'API connected' : health ? 'API unavailable' : 'Checking API…'}
        </p>
      </header>

      <div className="layout">
        <section className="panel timeline-panel" aria-labelledby="timeline-title">
          <div className="section-header">
            <div><h2 id="timeline-title">Plan timeline</h2><p className="muted">Pacific/Auckland</p></div>
            <div className="actions">
              <label className="date-label">Plan date<input type="date" value={date} onChange={(event) => {
                if (event.target.value) { setDate(event.target.value); setRunSlot(undefined); setRefreshFailed(false) }
              }} /></label>
              <button type="button" onClick={() => void refresh()} disabled={refreshing}>{refreshing ? 'Refreshing…' : 'Refresh plan'}</button>
            </div>
          </div>
          {refreshFailed && <p className="error" role="alert">Could not refresh the plan</p>}
          {plan?.failed && <p className="error" role="alert">Could not load the plan</p>}
          {!plan && <p className="muted">Loading the plan…</p>}
          {schedule?.stale && <p className="notice">Some provider data is stale</p>}
          {schedule && !slots.length && !schedule.unschedulable.length && <p className="empty">No active appliances</p>}
          {slots.length > 0 && (
            <div className="timeline" aria-label="Recommended slots">
              {slots.map((slot) => (
                <article className="slot" key={slot.applianceId}>
                  <div className="slot-header">
                    <time dateTime={slot.start}>{slot.start.slice(11, 16)} {slot.start.slice(-6)}</time>
                    <span> to </span>
                    <time dateTime={slot.end}>{slot.end.slice(11, 16)} {slot.end.slice(-6)}</time>
                  </div>
                  <h3>{applianceName(slot.applianceId)}</h3>
                  <div className="amounts"><span>Estimated cost <strong>{currency(slot.costCents)}</strong></span><span><strong>{currency(slot.savingCentsVsPeak)}</strong> savings vs peak</span></div>
                  <p className="muted">{slot.reason}</p>
                  <button type="button" onClick={() => setRunSlot(slot)}>Record run</button>
                </article>
              ))}
            </div>
          )}
          {!!schedule?.unschedulable.length && <div className="unscheduled">
            <h3>Unscheduled</h3>
            <ul>{schedule.unschedulable.map(({ applianceId, reason }) => (
              <li key={applianceId}><strong>{applianceName(applianceId)}</strong><span>{reasons[reason]}</span></li>
            ))}</ul>
          </div>}
          {runSlot && <RunForm key={runSlot.applianceId + runSlot.start} slot={runSlot} name={applianceName(runSlot.applianceId)}
            onSaved={() => setSavingsVersion((version) => version + 1)} onClose={() => setRunSlot(undefined)} />}
        </section>

        <aside>
          <section className="panel" aria-labelledby="appliances-title">
            <h2 id="appliances-title">Appliances</h2>
            {appliances?.failed && <p className="error" role="alert">Could not load appliances</p>}
            {!!appliances?.data?.length && <ul className="appliance-list">{appliances.data.map((item) => (
              <li key={item.id}><span>{item.name}{item.isActive === false && <small>Inactive</small>}</span>
                <button type="button" aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}>Edit</button></li>
            ))}</ul>}
            <h3 className="form-title">{editing ? `Edit ${editing.name}` : 'Add appliance'}</h3>
            <ApplianceForm key={editing?.id ?? 'new'} appliance={editing} onSaved={applianceSaved} onCancel={() => setEditing(undefined)} />
          </section>
          <section className="panel savings" aria-labelledby="savings-title">
            <div className="section-header"><h2 id="savings-title">Monthly savings</h2>
              <label className="date-label">Month<input type="month" value={month} onChange={(event) => {
                if (event.target.value) setMonth(event.target.value)
              }} /></label>
            </div>
            {savings?.failed && <p className="error" role="alert">Could not load savings</p>}
            {!savings && <p className="muted">Loading savings…</p>}
            {balance && <><p className="balance">{currency(balance.savingCents)}</p>
              <p className="muted">{balance.completedRuns} completed {balance.completedRuns === 1 ? 'run' : 'runs'} · {balance.runsWithoutBaseline} without a baseline</p></>}
          </section>
        </aside>
      </div>
    </main>
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing application root')
createRoot(root).render(<StrictMode><App /></StrictMode>)
