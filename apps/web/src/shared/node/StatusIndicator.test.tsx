import { render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/shared/api/mocks/server'
import { setNodeDown } from '@/shared/api/mocks/handlers'
import { queryClient } from '@/app/queryClient'
import { StatusIndicator } from './StatusIndicator'

const renderIt = (detailed = false) =>
  render(<QueryClientProvider client={queryClient}><StatusIndicator detailed={detailed} /></QueryClientProvider>)

test('healthy shows Online with a connected label', async () => {
  renderIt()
  expect(await screen.findByRole('status', { name: 'Clinic node and hub connected' })).toHaveTextContent('Online')
})

test('detailed variant shows the reachable line', async () => {
  renderIt(true)
  expect(await screen.findByText('Clinic node reachable · hub connected')).toBeInTheDocument()
})

test('hub offline shows the offline text', async () => {
  server.use(http.get('*/api/v1/health', () => HttpResponse.json({ node: 'ok', hub_reachable: false, last_hub_sync_at: null, read_only: false })))
  renderIt()
  const text = await screen.findByText('Offline — saved on clinic node')
  const dot = text.querySelector('span') ?? text.parentElement?.querySelector('span')
  expect(dot).toHaveClass('bg-warn-text')
  expect(dot).not.toHaveClass('bg-next')
})

test('unreachable shows the node unreachable text', async () => {
  setNodeDown(true)
  renderIt()
  expect(await screen.findByText('Node unreachable')).toBeInTheDocument()
})

test('shows nothing before the first health response', () => {
  const { container } = renderIt()
  expect(container).toBeEmptyDOMElement()
})
