import { act, render, screen, within } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { queryClient } from '@/app/queryClient'
import { appRoutes } from '@/app/router'
import { server } from '@/shared/api/mocks/server'
import { mkSession } from '@/test/factories'
import { setNodeDown } from '@/shared/api/mocks/handlers'
import { addRecent } from '@/shared/profile/recentPatients'
import { signIn } from '@/shared/session/session'

async function renderAs(user: string, state?: unknown) {
  await signIn(user, 'demo')
  const router = createMemoryRouter(appRoutes, { initialEntries: [{ pathname: '/', state }] })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}
const main = () => within(document.querySelector('main') as HTMLElement)
const recent = { patient_id: 'PT-0002', full_name: 'Otieno Synthetic', age_years: 37, birth_date_precision: 'exact' as const, sex: 'male' as const, local_clinic_id: 'CE-0002' }

test.each([
  ['nurse1', 'Nurse — today'],
  ['co1', 'Clinical officer (physician) — today'],
])('%s landing heading is role-named', async (user, title) => {
  await renderAs(user)
  expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument()
})

test('search is autofocused with placeholder and has no duplicate nav cards', async () => {
  await renderAs('nurse1')
  const box = await screen.findByLabelText('Find patient')
  expect(box).toHaveFocus()
  expect(box).toHaveAttribute('placeholder', 'Name or clinic ID')
  expect(main().queryByRole('link', { name: /Triage/ })).toBeNull()
})

test('focusSearch state focuses the input', async () => {
  await renderAs('nurse1', { focusSearch: true })
  expect(await screen.findByLabelText('Find patient')).toHaveFocus()
})

test('recents show under search only when present', async () => {
  await renderAs('nurse1')
  await screen.findByLabelText('Find patient')
  expect(main().queryByText('Recent patients')).toBeNull()
  act(() => addRecent(recent))
  expect(await main().findByText('Recent patients')).toBeInTheDocument()
  expect(main().getByRole('link', { name: /Otieno Synthetic/ })).toHaveAttribute('href', '/patients/PT-0002')
})

test('result row shows initials, age, sex and clinic id; similar names are flagged', async () => {
  await renderAs('nurse1')
  await userEvent.type(await screen.findByLabelText('Find patient'), 'synthetic')
  const row = await main().findByRole('link', { name: /Otieno Synthetic/ })
  expect(row).toHaveTextContent('OS')
  expect(row).toHaveTextContent(/\d+ y · Male · CE-0002/)
  expect(within(row).queryByText('Similar name — check clinic ID')).toBeNull()
  const achieng = main().getAllByRole('link', { name: /Achieng Synthetic/ })
  expect(achieng).toHaveLength(2)
  for (const a of achieng) expect(within(a).getByText('Similar name — check clinic ID')).toBeInTheDocument()
})

test('age precision: exact, estimated (~) and unknown', async () => {
  server.use(
    http.post('*/api/v1/patients/search', () =>
      HttpResponse.json({
        items: [
          { patient_id: 'A', full_name: 'Aa Exact', birth_date: '2000-01-01', birth_date_precision: 'exact', sex: 'male', local_clinic_id: 'CE-A' },
          { patient_id: 'B', full_name: 'Bb Estimated', birth_date: '2000-01-01', birth_date_precision: 'estimated', sex: 'male', local_clinic_id: 'CE-B' },
          { patient_id: 'C', full_name: 'Cc Unknown', birth_date: '2000-01-01', birth_date_precision: 'unknown', sex: 'male', local_clinic_id: 'CE-C' },
          { patient_id: 'D', full_name: 'Dd NoDob', birth_date: null, birth_date_precision: 'exact', sex: 'male', local_clinic_id: 'CE-D' },
          { patient_id: 'E', full_name: 'Ee Future', birth_date: '2999-01-01', birth_date_precision: 'exact', sex: 'male', local_clinic_id: 'CE-E' },
        ],
      }),
    ),
  )
  await renderAs('nurse1')
  await userEvent.type(await screen.findByLabelText('Find patient'), 'x')
  const row = async (n: RegExp) => main().findByRole('link', { name: n })
  expect(await row(/Aa Exact/)).toHaveTextContent(/^AE.*\d+ y · Male/)
  const est = await row(/Bb Estimated/)
  expect(within(est).getByText(/^~\d+ y$/)).toBeInTheDocument()
  expect(within(est).getByText(/^about \d+ years$/)).toBeInTheDocument()
  for (const n of [/Cc Unknown/, /Dd NoDob/, /Ee Future/]) expect(await row(n)).toHaveTextContent('Age unknown')
})

test('similar-name key ignores case, accents, punctuation and spacing', async () => {
  server.use(
    http.post('*/api/v1/patients/search', () =>
      HttpResponse.json({
        items: [
          { patient_id: 'A', full_name: 'José  O\'Neil', birth_date: null, birth_date_precision: 'unknown', sex: 'male', local_clinic_id: 'CE-A' },
          { patient_id: 'B', full_name: 'jose oneil ', birth_date: null, birth_date_precision: 'unknown', sex: 'male', local_clinic_id: 'CE-B' },
        ],
      }),
    ),
  )
  await renderAs('nurse1')
  await userEvent.type(await screen.findByLabelText('Find patient'), 'j')
  expect(await main().findAllByText('Similar name — check clinic ID')).toHaveLength(2)
})

test('recent rows carry the similar-name flag too', async () => {
  await renderAs('nurse1')
  act(() => {
    addRecent({ ...recent, patient_id: 'PT-0001', full_name: 'Achieng Synthetic', local_clinic_id: 'CE-0001' })
    addRecent({ ...recent, patient_id: 'PT-0004', full_name: 'Achieng Synthetic', local_clinic_id: 'CE-0004' })
  })
  expect(await main().findAllByText('Similar name — check clinic ID')).toHaveLength(2)
})

test('reachability flipping does not steal focus', async () => {
  await renderAs('nurse1', undefined)
  await screen.findByLabelText('Find patient')
  const other = document.createElement('button')
  document.body.append(other)
  other.focus()
  setNodeDown(true)
  await act(() => queryClient.invalidateQueries({ queryKey: ['node-health'] }))
  await screen.findByText('Search unavailable — clinic node unreachable')
  expect(other).toHaveFocus()
  other.remove()
})

test('empty result message', async () => {
  await renderAs('nurse1')
  await userEvent.type(await screen.findByLabelText('Find patient'), 'zzzz')
  expect(await screen.findByText('No patient found. Check spelling or clinic ID.')).toBeInTheDocument()
})

test('node unreachable disables search with a status message and keeps recents', async () => {
  await signIn('nurse1', 'demo')
  addRecent(recent)
  setNodeDown(true)
  const router = createMemoryRouter(appRoutes, { initialEntries: ['/'] })
  render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>)
  expect(await screen.findByText('Search unavailable — clinic node unreachable')).toHaveAttribute('role', 'status')
  expect(screen.getByLabelText('Find patient')).toBeDisabled()
  expect(main().getByRole('link', { name: /Otieno Synthetic/ })).toBeInTheDocument()
})

test('roles without patient access get no search', async () => {
  server.use(
    http.post('*/api/v1/sessions', () =>
      HttpResponse.json(mkSession({ roles: ['clinic_admin'], capabilities: ['admin.node', 'patient.search'] })),
    ),
  )
  await renderAs('x')
  expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
  expect(screen.queryByLabelText('Find patient')).toBeNull()
})
