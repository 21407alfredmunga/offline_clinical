import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, useState } from 'react'
import { ModalDialog } from './ModalDialog'

function Harness() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Trigger</button>
      {open && (
        <ModalDialog label="Sheet" onClose={() => setOpen(false)} className="">
          <button type="button" onClick={() => setOpen(false)}>Cancel</button>
        </ModalDialog>
      )}
    </>
  )
}

test('StrictMode: focus returns to the trigger after Cancel, Esc and backdrop', async () => {
  const original = HTMLDialogElement.prototype.showModal
  // Real browsers move focus into the dialog on showModal.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
    this.querySelector('button')?.focus()
  }
  try {
    render(<StrictMode><Harness /></StrictMode>)
    const trigger = screen.getByRole('button', { name: 'Trigger' })
    await userEvent.click(trigger)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(trigger).toHaveFocus()
    await userEvent.click(trigger)
    screen.getByRole('dialog').dispatchEvent(new Event('close')) // Esc
    await userEvent.click(trigger) // no-op if already restored
    expect(screen.queryByRole('dialog')).not.toBeNull()
    await userEvent.click(screen.getByRole('dialog')) // backdrop = the dialog element itself
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(trigger).toHaveFocus()
  } finally {
    HTMLDialogElement.prototype.showModal = original
  }
})
