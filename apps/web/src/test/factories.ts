import type { Session } from '@/shared/session/session'

export function mkSession(overrides: Partial<Session> = {}): Session {
  return {
    user_id: 'u-test',
    display_name: 'Test User',
    roles: ['nurse'],
    capabilities: [],
    workspace_mode: 'role',
    physician_label: false,
    context_epoch: null,
    locked: false,
    ...overrides,
  }
}
