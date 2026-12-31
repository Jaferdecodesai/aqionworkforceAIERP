/**
 * Configurable WPS transfer-floor rule.
 * Status UNVERIFIED. The UI must not claim a legal basis for this gate.
 */
export type WpsDenominator = 'gross_earned' | 'fixed_contract'
export type WpsBehaviour = 'block' | 'warn'

export interface WpsGateConfig {
  floorBps: number
  denominator: WpsDenominator
  behaviour: WpsBehaviour
  status: 'UNVERIFIED'
  formulaLabel: string
}

export const DEFAULT_WPS_GATE: WpsGateConfig = {
  floorBps: 8500,
  denominator: 'gross_earned',
  behaviour: 'block',
  status: 'UNVERIFIED',
  formulaLabel: 'Net pay ÷ gross earned ≥ 85%',
}

export function wpsFormula(config: WpsGateConfig): string {
  const denom = config.denominator === 'gross_earned' ? 'gross earned' : 'fixed contract wage'
  const pct = (config.floorBps / 100).toFixed(0)
  return `Net pay ÷ ${denom} ≥ ${pct}%`
}
