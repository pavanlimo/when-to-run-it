import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Appliance, ApplianceInput, PlanSlot, Run, RunInput } from '@when-to-run-it/shared'
import { api, submit } from './api.ts'

function useAction() {
  const [message, setMessage] = useState<{ text: string; error?: boolean }>()
  const [busy, setBusy] = useState(false)
  async function execute(action: () => Promise<void>, success: string) {
    setMessage(undefined)
    setBusy(true)
    try {
      await action()
      setMessage({ text: success })
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : 'Could not save', error: true })
    } finally {
      setBusy(false)
    }
  }
  return { busy, execute, message }
}

function Feedback({ message }: { message?: { text: string; error?: boolean } }) {
  return message ? <p className={message.error ? 'error' : 'success'} role={message.error ? 'alert' : 'status'}>{message.text}</p> : null
}

export function ApplianceForm({ appliance, onSaved, onCancel }: {
  appliance?: Appliance; onSaved: () => void; onCancel: () => void
}) {
  const { busy, execute, message } = useAction()
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const input: ApplianceInput = {
      name: String(data.get('name') ?? ''),
      powerKw: Number(data.get('power')),
      durationMins: Number(data.get('duration')),
      earliestTime: String(data.get('earliest')),
      latestTime: String(data.get('latest')),
      mustFinishBy: String(data.get('deadline') ?? '') || null,
      sameCircuit: data.has('circuit'),
      isActive: data.has('active'),
    }
    void execute(async () => {
      await submit<Appliance>(appliance ? '/appliances/' + encodeURIComponent(appliance.id) : '/appliances', appliance ? 'PUT' : 'POST', input)
      if (!appliance) form.reset()
      onSaved()
    }, appliance ? 'Appliance saved' : 'Appliance added')
  }

  function remove() {
    if (!appliance || !window.confirm(`Remove ${appliance.name} from planning?`)) return
    void execute(async () => {
      await api('/appliances/' + encodeURIComponent(appliance.id), { method: 'DELETE' })
      onSaved()
      onCancel()
    }, 'Appliance removed')
  }

  return (
    <form aria-label="Appliance details" className="form" noValidate onSubmit={save}>
      <label>Name<input name="name" defaultValue={appliance?.name} required /></label>
      <div className="pair">
        <label>Power (kW)<input type="number" name="power" min=".001" step=".001" defaultValue={appliance?.powerKw} /></label>
        <label>Duration (minutes)<input type="number" name="duration" min="30" step="30" defaultValue={appliance?.durationMins ?? 30} /></label>
      </div>
      <div className="pair">
        <label>Earliest start<input name="earliest" defaultValue={appliance?.earliestTime ?? '08:00'} /></label>
        <label>Latest finish<input name="latest" defaultValue={appliance?.latestTime ?? '22:00'} /></label>
      </div>
      <label>Must finish by (optional)<input name="deadline" defaultValue={appliance?.mustFinishBy ?? ''} /></label>
      <p className="muted">Use 24-hour times on the hour or half-hour.</p>
      <label className="check"><input name="circuit" type="checkbox" defaultChecked={appliance?.sameCircuit ?? false} /> Shares a circuit</label>
      <label className="check"><input name="active" type="checkbox" defaultChecked={appliance?.isActive ?? true} /> Active in planning</label>
      <div className="actions">
        <button className="primary" disabled={busy}>{appliance ? 'Save appliance' : 'Add appliance'}</button>
        {appliance && <><button type="button" onClick={onCancel}>Cancel</button><button type="button" onClick={remove} disabled={busy}>Remove</button></>}
      </div>
      <Feedback message={message} />
    </form>
  )
}

export function RunForm({ slot, name, onSaved, onClose }: {
  slot: PlanSlot; name: string; onSaved: () => void; onClose: () => void
}) {
  const { busy, execute, message } = useAction()
  const [status, setStatus] = useState<'done' | 'missed'>('done')
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const reference = { applianceId: slot.applianceId, plannedStart: slot.start }
    const input: RunInput = status === 'missed' ? { ...reference, status } : {
      ...reference, status, actualStart: String(data.get('start')), actualEnd: String(data.get('end')),
      actualCostCents: String(data.get('cost')).trim() === '' ? NaN : Number(data.get('cost')),
    }
    void execute(async () => {
      await submit<Run>('/runs', 'POST', input)
      onSaved()
    }, 'Run saved')
  }
  return (
    <form aria-label="Run outcome" className="form run-form" noValidate onSubmit={save}>
      <h3>Run outcome · {name}</h3>
      <label>Outcome<select value={status} onChange={(event) => setStatus(event.target.value === 'missed' ? 'missed' : 'done')}>
        <option value="done">Done</option><option value="missed">Missed</option>
      </select></label>
      {status === 'done' && <>
        <label>Actual start<input name="start" defaultValue={slot.start} aria-describedby="run-offset" /></label>
        <label>Actual end<input name="end" defaultValue={slot.end} aria-describedby="run-offset" /></label>
        <p id="run-offset" className="muted">Keep the Auckland UTC offset at the end of each timestamp.</p>
        <label>Actual cost (cents)<input type="number" name="cost" step="1" defaultValue={slot.costCents} /></label>
      </>}
      <div className="actions"><button className="primary" disabled={busy}>Save run</button><button type="button" onClick={onClose}>Close</button></div>
      <Feedback message={message} />
    </form>
  )
}
