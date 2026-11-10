import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, localDay, monthKey, relativeDay, weekStart } from './dates'

describe('dates', () => {
  it('donne le lundi de la semaine, dimanche compris', () => {
    expect(weekStart('2026-11-09')).toBe('2026-11-09')
    expect(weekStart('2026-11-11')).toBe('2026-11-09')
    expect(weekStart('2026-11-15')).toBe('2026-11-09')
    expect(weekStart('2026-11-16')).toBe('2026-11-16')
  })

  it('ajoute des jours à travers mois et années', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('compte les jours malgré les changements d heure', () => {
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2)
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2)
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29')
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
  })

  it('écrit le jour relatif', () => {
    expect(relativeDay('2026-11-09', '2026-11-09')).toBe("aujourd'hui")
    expect(relativeDay('2026-11-08', '2026-11-09')).toBe('hier')
    expect(relativeDay('2026-11-05', '2026-11-09')).toBe('il y a 4 jours')
  })

  it('formate le jour local et le mois', () => {
    expect(localDay(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(monthKey('2026-11-09')).toBe('2026-11')
  })
})
