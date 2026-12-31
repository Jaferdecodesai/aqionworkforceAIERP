import { DEFAULT_WPS_GATE, wpsFormula, type WpsGateConfig } from '../config/wpsGateConfig'
import { RULE } from '../config/statutoryRules'
import type { Fils } from './money'

export interface WpsGateInput {
  grossEarnedFils: Fils
  fixedFils: Fils
  netPayFils: Fils
  nationality: string
  mohrePersonId: string
  routingCode: string
  ibanValid: boolean
}

export interface WpsGateResult {
  denominatorFils: Fils
  ratioBps: number
  passesFloor: boolean
  emiratiWageOk: boolean
  mohreOk: boolean
  routingOk: boolean
  ibanOk: boolean
  status: 'Verified' | 'Review' | 'Blocked'
  reasons: string[]
  formula: string
  behaviour: WpsGateConfig['behaviour']
}

export function evaluateWpsGate(input: WpsGateInput, config: WpsGateConfig = DEFAULT_WPS_GATE): WpsGateResult {
  const denominatorFils = config.denominator === 'fixed_contract' ? input.fixedFils : input.grossEarnedFils
  const ratioBps = denominatorFils === 0 ? 0 : Math.round((input.netPayFils * 10_000) / denominatorFils)
  const passesFloor = denominatorFils > 0 && input.netPayFils * 10_000 >= denominatorFils * config.floorBps
  const emiratiWageOk = input.nationality !== 'AE' || input.fixedFils >= RULE.emiratiMinWageFils
  const mohreOk = /^\d{14}$/.test(input.mohrePersonId)
  const routingOk = /^\d{9}$/.test(input.routingCode)
  const ibanOk = input.ibanValid
  const reasons: string[] = []
  if (!passesFloor) reasons.push(`Transfer floor not met (${wpsFormula(config)})`)
  if (!emiratiWageOk) reasons.push('Emirati contract-wage check failed')
  if (!mohreOk) reasons.push('MoHRE Person ID must be 14 digits')
  if (!routingOk) reasons.push('Routing code must be 9 digits')
  if (!ibanOk) reasons.push('IBAN failed MOD-97')

  let status: WpsGateResult['status'] = 'Verified'
  if (!mohreOk || !routingOk || !ibanOk || !emiratiWageOk) status = 'Blocked'
  else if (!passesFloor) status = config.behaviour === 'block' ? 'Blocked' : 'Review'

  return {
    denominatorFils,
    ratioBps,
    passesFloor,
    emiratiWageOk,
    mohreOk,
    routingOk,
    ibanOk,
    status,
    reasons,
    formula: wpsFormula(config),
    behaviour: config.behaviour,
  }
}
