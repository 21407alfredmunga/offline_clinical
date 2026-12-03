import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { server } from '@/shared/api/mocks/server'
import { getContext } from '@/shared/context/patientContext'
import { queryClient } from './queryClient'
import { lock, signIn, signOut, unlock } from '@/shared/session/session'
import { App } from './App'

test('renders app name on the sign-in page', () => {
  render(<App />)
  expect(screen.getByText('Clinic Edge')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
})

test('locking empties the patient query cache (reset wired by App alone)', async () => {
  await signIn('nurse1', 'demo')
  render(<App />)
  queryClient.setQueryData(['patient', 'PT-0001'], { x: 1 })
  await act(async () => { await lock('manual') })
  expect(queryClient.getQueryCache().findAll({ queryKey: ['patient'] })).toHaveLength(0)
})

const puts: string[] = []

async function openAchieng() {
  await userEvent.type(await screen.findByLabelText('Find patient'), 'Achieng')
  await userEvent.click(await screen.findByRole('link', { name: /Achieng.*CE-0001/ }))
  await screen.findByRole('region', { name: 'Patient identity' })
  expect(window.location.pathname).toBe('/patients/PT-0001')
  // Counted from here on: any context PUT after lock/unlock or sign-out/sign-in is an auto-reopen.
  puts.length = 0
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'PUT' && request.url.includes('/sessions/current/context')) puts.push(request.url)
  })
}

async function expectFreshStart() {
  await screen.findByLabelText('Find patient')
  await act(async () => { await new Promise((r) => setTimeout(r, 300)) })
  expect(window.location.pathname).toBe('/')
  expect(getContext().patientId).toBeNull()
  expect(screen.queryByText(/Achieng/)).toBeNull()
  expect(puts).toHaveLength(0)
  server.events.removeAllListeners()
}

test('unlock starts at "/" and never reopens the previous patient', async () => {
  await signIn('nurse1', 'demo')
  render(<App />)
  await openAchieng()
  await act(async () => { await lock('manual') })
  await act(async () => { await unlock('demo') })
  await expectFreshStart()
})

test('sign-out then sign-in starts at "/" with no patient', async () => {
  await signIn('nurse1', 'demo')
  render(<App />)
  await openAchieng()
  await act(async () => { await signOut() })
  await act(async () => { await signIn('co1', 'demo') })
  await expectFreshStart()
})
