import { RULE } from '../config/statutoryRules'
import { roundFils, type Fils } from './money'

export interface GratuityInput {
  basicFils: Fils
  fixedFils: Fils
  daysEmployed: number
  unpaidLeaveDays: number
  unusedAnnualLeaveDays: number
  outstandingLoanFils: Fils
  nationality: string
}

export interface GratuityResult {
  netServiceDays: number
  netServiceYears: number
  gratuityFils: Fils
  leaveEncashmentFils: Fils
  loanDeductionFils: Fils
  netSettlementFils: Fils
  capFils: Fils
  eligible: boolean
  slaDays: number
}

export function computeGratuity(input: GratuityInput): GratuityResult {
  const netServiceDays = input.daysEmployed - input.unpaidLeaveDays
  const netServiceYears = netServiceDays / 365
  const dailyBasic = input.basicFils / RULE.monthDays
  const capFils = 24 * input.fixedFils
  let gratuityFils = 0
  const eligible = netServiceYears >= 1 && input.nationality !== 'AE'
  if (eligible) {
    if (netServiceYears <= 5) {
      gratuityFils = roundFils(netServiceYears * 21 * dailyBasic)
    } else {
      gratuityFils = roundFils((105 + (netServiceYears - 5) * 30) * dailyBasic)
    }
    if (gratuityFils > capFils) gratuityFils = capFils
  }
  const leaveEncashmentFils = roundFils(input.unusedAnnualLeaveDays * dailyBasic)
  const netSettlementFils = gratuityFils + leaveEncashmentFils - input.outstandingLoanFils
  return {
    netServiceDays,
    netServiceYears,
    gratuityFils,
    leaveEncashmentFils,
    loanDeductionFils: input.outstandingLoanFils,
    netSettlementFils,
    capFils,
    eligible,
    slaDays: RULE.finalDuesDays,
  }
}

/** PRD worked example inputs, in fils. */
export const GRATUITY_WORKED_EXAMPLE: GratuityInput = {
  basicFils: 450_000,
  fixedFils: 750_000,
  daysEmployed: 2325,
  unpaidLeaveDays: 15,
  unusedAnnualLeaveDays: 12,
  outstandingLoanFils: 120_000,
  nationality: 'IN',
}
