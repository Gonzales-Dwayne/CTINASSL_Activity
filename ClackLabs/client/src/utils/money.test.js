import { describe, expect, it } from 'vitest'
import { convertUsdCentsToPesoCents, formatPesoCents, formatPesos } from './money'

describe('PHP money helpers', () => {
  it('converts USD cents into peso centavos using the configured exchange rate', () => {
    expect(convertUsdCentsToPesoCents(10000)).toBe(639600)
    expect(convertUsdCentsToPesoCents(0)).toBe(0)
  })

  it('formats centavos and whole-peso values as Philippine pesos', () => {
    expect(formatPesoCents(825084)).toContain('8,250.84')
    expect(formatPesos(139)).toContain('139.00')
  })
})
