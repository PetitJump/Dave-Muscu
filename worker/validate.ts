import { EQUIPMENTS, MUSCLES, type SyncTable } from '../src/data/types'

// Chaque ligne reçue est vérifiée champ par champ avant d'entrer en base.

const ID = /^[A-Za-z0-9_-]{1,64}$/
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

type Row = Record<string, unknown>

const isNumber = (v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
const isInt = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && isNumber(v, min, max)
const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max
const isName = (v: unknown, max: number): v is string => isText(v, max) && v.trim().length > 0
const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v)
const isDay = (v: unknown): v is string => typeof v === 'string' && DAY.test(v)
const isIdList = (v: unknown, max: number) => Array.isArray(v) && v.length <= max && v.every(isId)

const base = (r: Row) => isId(r.id) && isNumber(r.updatedAt) && (r.deletedAt === null || isNumber(r.deletedAt))

export const VALIDATORS: Record<SyncTable, (r: Row) => boolean> = {
  exercises: (r) => base(r) && isName(r.name, 60) && MUSCLES.includes(r.muscle as never) && EQUIPMENTS.includes(r.equipment as never),
  templates: (r) => base(r) && isName(r.name, 40) && isIdList(r.exerciseIds, 60),
  sessions: (r) =>
    base(r) &&
    isName(r.name, 40) &&
    (r.templateId === null || isId(r.templateId)) &&
    isIdList(r.exerciseIds, 80) &&
    isDay(r.day) &&
    isNumber(r.startedAt) &&
    (r.endedAt === null || isNumber(r.endedAt)),
  sets: (r) =>
    base(r) &&
    isId(r.sessionId) &&
    isId(r.exerciseId) &&
    isInt(r.position, 0, 500) &&
    isDay(r.day) &&
    isNumber(r.weight, 0, 2000) &&
    isInt(r.reps, 0, 1000) &&
    (r.effort === null || r.effort === 'facile' || r.effort === 'moyen' || r.effort === 'dur') &&
    isText(r.note, 200) &&
    isNumber(r.doneAt),
  bodyweights: (r) => base(r) && isDay(r.day) && isNumber(r.kg, 20, 400),
}

export const isRow = (value: unknown): value is Row => typeof value === 'object' && value !== null && !Array.isArray(value)
