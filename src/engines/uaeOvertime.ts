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

/** Hourly basic in fils, rounded half away from zero. Pay uses integer fils throughout. */
export function hourlyBasicRate(basicFils: Fils): Fils {
  return roundFils((basicFils * 100) / RULE.hoursDivisor) / 100
}

function otPayFils(hours: number, numerator: number, basicFils: Fils): Fils {
  const hourHundredths = Math.round(hours * 100)
  return roundFils((hourHundredths * numerator * basicFils) / (100 * 100 * RULE.hoursDivisor))
}

export function computeOvertime(input: OvertimeInput): OvertimeResult {
  const dayPayFils = otPayFils(input.dayHours, RULE.dayOtNumerator, input.basicFils)
  const nightPayFils = otPayFils(input.nightHours, RULE.nightOtNumerator, input.basicFils)
  const restPayFils = otPayFils(input.restHours, RULE.restOtNumerator, input.basicFils)
  return {
    hourlyBasicFils: hourlyBasicRate(input.basicFils),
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
