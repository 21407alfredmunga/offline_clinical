import { render, screen } from '@testing-library/react'
import { StatusBadge } from './StatusBadge'

test.each([
  ['danger', 'text-destructive'],
  ['warning', 'text-warn-text'],
  ['neutral', 'bg-neutral-bg'],
  ['muted', 'text-muted-foreground'],
  ['ok', 'text-ok'],
] as const)('%s tone carries its colour classes and visible text', (tone, cls) => {
  render(<StatusBadge tone={tone}>STATE</StatusBadge>)
  const b = screen.getByText('STATE')
  expect(b).toHaveClass(cls, 'font-extrabold', 'uppercase', 'text-xs', 'px-2', 'py-1', 'rounded-[4px]')
})
