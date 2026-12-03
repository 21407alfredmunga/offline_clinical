import { PT_MATERNITY, PT_NCD, PT_TB } from './fixtures'
import { setNodeDown } from './handlers'

const base = `${location.origin}/api/v1`
const post = (path: string, body: unknown, method = 'POST') =>
  fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'k1' },
    body: JSON.stringify(body),
  })

async function signInAndSelect(id: string) {
  await post('/sessions', { username: 'nurse1', password: 'demo' })
  const r = await post('/sessions/current/context', { patient_id: id, encounter_id: null }, 'PUT')
  return (await r.json()).context_epoch as string
}

test('non-context and unknown ids are indistinguishable 409 stale_context without a name', async () => {
  const epoch = await signInAndSelect(PT_MATERNITY.patient_id)
  const get = (id: string) => fetch(`${base}/patients/${id}/profile`, { headers: { 'X-Context-Epoch': epoch } })
  const known = await get(PT_TB.patient_id)
  const unknown = await get('nope')
  expect(unknown.status).toBe(known.status)
  expect(unknown.status).toBe(409)
  const body = await unknown.json()
  expect(body).toEqual(await known.json())
  expect(body.code).toBe('stale_context')
  expect(JSON.stringify(body)).not.toMatch(/Synthetic/)
})

test('malformed bodies are 422 validation_failed', async () => {
  expect((await post('/sessions', { username: 1 })).status).toBe(422)
  await signInAndSelect(PT_MATERNITY.patient_id)
  expect((await post('/sessions/current/context', { patient_id: 'PT-0001' }, 'PUT')).status).toBe(422)
})

test('maternity profile is typed and pregnant', async () => {
  const epoch = await signInAndSelect(PT_MATERNITY.patient_id)
  const r = await fetch(`${base}/patients/${PT_MATERNITY.patient_id}/profile`, {
    headers: { 'X-Context-Epoch': epoch },
  })
  expect((await r.json()).pregnancy.status).toBe('active')
})

test('profile with wrong epoch is 409 stale_context', async () => {
  await signInAndSelect(PT_NCD.patient_id)
  const r = await fetch(`${base}/patients/${PT_NCD.patient_id}/profile`, {
    headers: { 'X-Context-Epoch': 'old' },
  })
  expect(r.status).toBe(409)
  expect((await r.json()).code).toBe('stale_context')
})

test('login failure is generic 401; mutation without Idempotency-Key is 422', async () => {
  const bad = await post('/sessions', { username: 'nurse1', password: 'nope' })
  expect(bad.status).toBe(401)
  expect((await bad.json()).code).toBe('invalid_credentials')
  const r = await fetch(`${base}/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'nurse1', password: 'demo' }),
  })
  expect(r.status).toBe(422)
  expect((await r.json()).code).toBe('validation_failed')
})

test('no session is 401 session_expired; locked session reports locked and blocks patients', async () => {
  expect((await fetch(`${base}/sessions/current`)).status).toBe(401)
  const epoch = await signInAndSelect(PT_MATERNITY.patient_id)
  await post('/sessions/current/lock', { reason: 'manual' })
  const cur = await (await fetch(`${base}/sessions/current`)).json()
  expect(cur).toMatchObject({ locked: true, context_epoch: null })
  const r = await fetch(`${base}/patients/${PT_MATERNITY.patient_id}/profile`, {
    headers: { 'X-Context-Epoch': epoch },
  })
  expect(r.status).toBe(401)
  expect((await r.json()).code).toBe('session_locked')
  const un = await (await post('/sessions/current/unlock', { password: 'demo' })).json()
  expect(un).toMatchObject({ locked: false, context_epoch: null })
})

test('search returns summaries; node down errors every request', async () => {
  await signInAndSelect(PT_MATERNITY.patient_id)
  const r = await post('/patients/search', { query: 'achieng' })
  expect((await r.json()).items.map((p: { patient_id: string }) => p.patient_id)).toEqual(['PT-0001', 'PT-0004'])
  expect((await post('/patients/search', { query: '' })).status).toBe(422)
  setNodeDown(true)
  await expect(fetch(`${base}/health`)).rejects.toThrow()
})
