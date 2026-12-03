import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { avatarTints, tokens } from './tokens'

const channel = (hex: string, i: number) => {
  const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
const luminance = (hex: string) =>
  0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2)
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const css = readFileSync(resolve(__dirname, '../index.css'), 'utf8')

describe('Ocean Blue tokens', () => {
  const t = tokens
  it.each([
    ['ink on card', t.ink, t.card, 4.5],
    ['ink on page', t.ink, t.page, 4.5],
    ['muted on card', t.muted, t.card, 4.5],
    ['muted on page', t.muted, t.page, 4.5],
    ['white on primary', t.card, t.primary, 4.5],
    ['destructive on danger-bg', t.destructive, t.dangerBg, 4.5],
    ['ink on next', t.ink, t.next, 4.5],
    ['ok on card', t.ok, t.card, 4.5],
    ['input border on card', t.input, t.card, 3],
    ['ink on accent-tint', t.ink, t.accentTint, 4.5],
    // ok as icon/large text only on page; ok text must sit on card
    ['ok on page (icon/large)', t.ok, t.page, 3],
    ['primary on page', t.primary, t.page, 4.5],
    ['destructive on page', t.destructive, t.page, 4.5],
    ['warn-text on warn-bg (badge)', t.warnText, t.warnBg, 4.5],
    ['ink on neutral-bg (neutral badge)', t.ink, t.neutralBg, 4.5],
    ['muted on card (muted badge)', t.muted, t.card, 4.5],
    ['muted border on card', t.input, t.card, 3],
    ['ok on card (ok badge)', t.ok, t.card, 4.5],
  ])('%s', (_n, fg, bg, min) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(min)
  })

  it.each(avatarTints.map((c) => [c]))('ink on avatar tint %s', (tint) => {
    expect(contrast(t.ink, tint)).toBeGreaterThanOrEqual(4.5)
  })

  it('ink on the degraded banner (next at 30% over page)', () => {
    const over = (bg: string) => '#' + [0, 1, 2].map((i) => Math.round(0.3 * parseInt(t.next.slice(1 + i * 2, 3 + i * 2), 16) + 0.7 * parseInt(bg.slice(1 + i * 2, 3 + i * 2), 16)).toString(16).padStart(2, '0')).join('')
    expect(contrast(t.ink, over(t.page))).toBeGreaterThanOrEqual(4.5)
  })

  it('ink on the similar-name chip (next at 20% over card)', () => {
    const flat = '#' + [0, 1, 2].map((i) => Math.round(0.2 * parseInt(t.next.slice(1 + i * 2, 3 + i * 2), 16) + 0.8 * 255).toString(16).padStart(2, '0')).join('')
    expect(contrast(t.ink, flat)).toBeGreaterThanOrEqual(4.5)
  })

  const vars: Record<string, string> = {
    page: '--page', rail: '--rail', card: '--card', primary: '--primary', accentTint: '--accent-tint',
    border: '--border', input: '--input', ink: '--foreground', muted: '--muted-foreground',
    destructive: '--destructive', dangerBg: '--danger-bg', next: '--next', ok: '--ok',
    warnText: '--warn-text', warnBg: '--warn-bg', neutralBg: '--neutral-bg',
  }
  it.each(Object.entries(vars))('%s is declared as %s in index.css', (key, cssVar) => {
    const value = t[key as keyof typeof t]
    expect(css).toMatch(new RegExp(`${cssVar}:\\s*${value}\\b`, 'i'))
  })
})
