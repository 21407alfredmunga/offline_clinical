import '@testing-library/jest-dom/vitest'
import '@/shared/i18n'
import { server } from '@/shared/api/mocks/server'
import { resetMockState } from '@/shared/api/mocks/handlers'
import { __resetForTests } from '@/shared/context/patientContext'
import { queryClient } from '@/app/queryClient'
import { __resetSessionForTests } from '@/shared/session/session'
import { clearRecents } from '@/shared/profile/recentPatients'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
beforeEach(() => __resetSessionForTests())
afterEach(() => {
  server.resetHandlers()
  server.events.removeAllListeners()
  resetMockState()
  __resetForTests()
  __resetSessionForTests()
  clearRecents()
  queryClient.clear()
})
afterAll(() => server.close())

// jsdom lacks <dialog> modal methods.
HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
HTMLDialogElement.prototype.close = function () {
  if (!this.hasAttribute('open')) return
  this.removeAttribute('open')
  this.dispatchEvent(new Event('close'))
}
