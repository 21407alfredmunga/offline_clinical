export async function signInAs(username: string) {
  const r = await fetch(`${location.origin}/api/v1/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
    body: JSON.stringify({ username, password: 'demo' }),
  })
  if (!r.ok) throw new Error(`sign-in failed: ${r.status}`)
}
