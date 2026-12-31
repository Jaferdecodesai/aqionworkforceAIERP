import { RULE } from '../config/statutoryRules'
import { roundFils, type Fils } from './money'

export interface OvertimeInput {
  basicFils: Fils
  dayHours: number
  nightHours: number
  restHours: number
}

export interface OvertimeResult {
  hourlyBasicFils: number
  dayPayFils: Fils
  nightPayFils: Fils
  restPayFils: Fils
  totalOtFils: Fils
}

/** Hourly basic = B / 240, computed in fils with half-up rounding at the end of each bucket. */
export function hourlyBasicRate(basicFils: Fils): number {
  return basicFils / RULE.hoursDivisor
}

export function computeOvertime(input: OvertimeInput): OvertimeResult {
  const hourly = hourlyBasicRate(input.basicFils)
  const dayPayFils = roundFils(input.dayHours * (RULE.dayOtNumerator / 100) * hourly)
  const nightPayFils = roundFils(input.nightHours * (RULE.nightOtNumerator / 100) * hourly)
  const restPayFils = roundFils(input.restHours * (RULE.restOtNumerator / 100) * hourly)
  return {
    hourlyBasicFils: hourly,
    dayPayFils,
    nightPayFils,
    restPayFils,
    totalOtFils: dayPayFils + nightPayFils + restPayFils,
  }
}

export interface TimesheetSlice {
  workDate: string
  regHrs: number
  otDayHrs: number
  otNightHrs: number
  otRestHrs: number
}

export function sliceHours(slice: TimesheetSlice): number {
  return slice.regHrs + slice.otDayHrs + slice.otNightHrs + slice.otRestHrs
}

export function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd
}

export function rollingHours(slices: TimesheetSlice[], asOf: string, windowDays = RULE.rollingDays): number {
  const end = Date.parse(`${asOf}T00:00:00Z`)
  const start = end - (windowDays - 1) * 86_400_000
  let total = 0
  for (const slice of slices) {
    const t = Date.parse(`${slice.workDate}T00:00:00Z`)
    if (t >= start && t <= end) total += sliceHours(slice)
  }
  return total
}

export function breachesRollingCap(slices: TimesheetSlice[], asOf: string): boolean {
  return rollingHours(slices, asOf) > RULE.rollingHourCap
}

export function dailyBasicFils(basicFils: Fils): Fils {
  return roundFils(basicFils / RULE.monthDays)
}

export function unpaidLeaveDeductionFils(fixedFils: Fils, unpaidDays: number): Fils {
  return roundFils((fixedFils / RULE.monthDays) * unpaidDays)
}
