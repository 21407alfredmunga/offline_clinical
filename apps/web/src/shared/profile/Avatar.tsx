import { avatarTints } from '@/lib/tokens'
import { initials } from '@/app/ShellControls'

// Deterministic: the same patient always gets the same tint.
const tintFor = (id: string) => avatarTints[[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % avatarTints.length]

// No photo field exists in the contract; initials only.
export function Avatar({ id, name, className }: { id: string; name: string; className: string }) {
  return (
    <span aria-hidden="true" style={{ backgroundColor: tintFor(id) }} className={`grid shrink-0 place-items-center font-extrabold text-foreground ${className}`}>
      {initials(name)}
    </span>
  )
}
