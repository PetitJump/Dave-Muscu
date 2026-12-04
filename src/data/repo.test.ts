import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { hasData, loadDemo } from './demo'
import * as repo from './repo'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('base locale', () => {
  it('reprend la séance en cours au lieu d en ouvrir une autre', async () => {
    const template = await repo.createTemplate('Push', ['chest-press', 'pec-deck'])
    const first = await repo.startSession(template)
    const second = await repo.startSession(null)
    expect(second).toBe(first)
    const session = await db.sessions.get(first)
    expect(session).toMatchObject({ name: 'Push', exerciseIds: ['chest-press', 'pec-deck'], endedAt: null })
  })

  it('numérote les séries exercice par exercice et ajoute l exercice à la séance', async () => {
    const id = await repo.startSession(null)
    const a = await repo.logSet(id, 'chest-press', { weight: 60, reps: 10, effort: 'moyen', note: ' siège 4 ' })
    const b = await repo.logSet(id, 'chest-press', { weight: 62.5, reps: 9, effort: 'dur', note: '' })
    const c = await repo.logSet(id, 'pec-deck', { weight: 40, reps: 12, effort: null, note: '' })
    expect([a.position, b.position, c.position]).toEqual([0, 1, 0])
    expect(a.note).toBe('siège 4')
    expect((await db.sessions.get(id))?.exerciseIds).toEqual(['chest-press', 'pec-deck'])
  })

  it('reprend la numérotation après une série supprimée', async () => {
    const id = await repo.startSession(null)
    await repo.logSet(id, 'chest-press', { weight: 60, reps: 10, effort: null, note: '' })
    const b = await repo.logSet(id, 'chest-press', { weight: 60, reps: 10, effort: null, note: '' })
    await repo.deleteSet(b.id)
    const c = await repo.logSet(id, 'chest-press', { weight: 60, reps: 10, effort: null, note: '' })
    expect(c.position).toBe(1)
  })

  it('supprime une séance terminée sans aucune série', async () => {
    const id = await repo.startSession(null)
    expect(await repo.finishSession(id)).toBe('empty')
    expect((await db.sessions.get(id))?.deletedAt).not.toBeNull()
    expect(await repo.getActiveSession()).toBeUndefined()
  })

  it('termine une séance avec des séries', async () => {
    const id = await repo.startSession(null)
    await repo.logSet(id, 'chest-press', { weight: 60, reps: 10, effort: null, note: '' })
    expect(await repo.finishSession(id)).toBe('saved')
    expect((await db.sessions.get(id))?.endedAt).toBeTypeOf('number')
  })

  it('abandonne une séance avec ses séries', async () => {
    const id = await repo.startSession(null)
    const s = await repo.logSet(id, 'chest-press', { weight: 60, reps: 10, effort: null, note: '' })
    await repo.cancelSession(id)
    expect((await db.sets.get(s.id))?.deletedAt).not.toBeNull()
    expect((await db.sessions.get(id))?.deletedAt).not.toBeNull()
  })

  it('note chaque écriture dans la file d envoi', async () => {
    const t = await repo.createTemplate('Pull', ['tirage-vertical'])
    await repo.updateTemplate(t.id, { name: 'Pull lourd' })
    const pending = await db.outbox.toArray()
    expect(pending).toEqual([{ table: 'templates', id: t.id }])
  })

  it('garde un seul poids de corps par jour', async () => {
    await repo.logBodyWeight(74.24, '2026-11-09')
    await repo.logBodyWeight(74.6, '2026-11-09')
    const rows = await db.bodyweights.toArray()
    expect(rows).toHaveLength(1)
    expect(rows[0].kg).toBe(74.6)
  })

  it('masque et réaffiche un exercice du catalogue', async () => {
    await repo.createProfile(' Léo ', 'basic-fit')
    await repo.setHidden('hack-squat', true)
    await repo.setHidden('hack-squat', true)
    expect((await repo.getProfile())?.hidden).toEqual(['hack-squat'])
    await repo.setHidden('hack-squat', false)
    expect(await repo.getProfile()).toMatchObject({ pseudo: 'Léo', hidden: [] })
  })

  it('importe une sauvegarde : la version la plus récente gagne', async () => {
    const t = await repo.createTemplate('Push', ['chest-press'])
    const backup = await repo.exportBackup()
    await repo.updateTemplate(t.id, { name: 'Push récent' })
    const merged = await repo.importBackup(JSON.parse(JSON.stringify(backup)))
    expect(merged).toBe(0)
    expect((await db.templates.get(t.id))?.name).toBe('Push récent')

    const newer = JSON.parse(JSON.stringify(backup))
    newer.tables.templates[0] = { ...newer.tables.templates[0], name: 'Push du fichier', updatedAt: Date.now() + 60_000 }
    expect(await repo.importBackup(newer)).toBe(1)
    expect((await db.templates.get(t.id))?.name).toBe('Push du fichier')
  })

  it('refuse un fichier qui n est pas une sauvegarde', async () => {
    await expect(repo.importBackup({ hello: 'world' })).rejects.toThrow('sauvegarde')
  })

  it('charge les données d exemple seulement sur une appli vide, sans les envoyer', async () => {
    expect(await hasData()).toBe(false)
    await loadDemo()
    expect(await db.sessions.count()).toBeGreaterThan(20)
    expect(await db.outbox.count()).toBe(0)
    await expect(loadDemo()).rejects.toThrow()
  })

  it('génère des identifiants uniques', () => {
    const ids = new Set(Array.from({ length: 200 }, () => repo.newId()))
    expect(ids.size).toBe(200)
  })
})

describe('séance oubliée', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('termine peu après la dernière série quand on clique longtemps après', async () => {
    const id = await repo.startSession(null)
    const s = await repo.logSet(id, 'chest-press', { weight: 60, reps: 10, effort: null, note: '' })
    await repo.finishSession(id, s.doneAt + 5 * 60 * 60_000)
    expect((await db.sessions.get(id))?.endedAt).toBe(s.doneAt + 15 * 60_000)
  })

  it('ferme au lancement une séance restée ouverte sans activité', async () => {
    const id = await repo.startSession(null)
    const s = await repo.logSet(id, 'chest-press', { weight: 60, reps: 10, effort: null, note: '' })
    await repo.closeStaleSession(s.doneAt + 60_000)
    expect(await repo.getActiveSession()).toBeDefined()
    await repo.closeStaleSession(s.doneAt + repo.STALE_AFTER + 60_000)
    expect(await repo.getActiveSession()).toBeUndefined()
    expect((await db.sessions.get(id))?.endedAt).toBe(s.doneAt + 15 * 60_000)
  })

  it('supprime au lancement une séance oubliée sans série', async () => {
    const id = await repo.startSession(null)
    const started = (await db.sessions.get(id))!.startedAt
    await repo.closeStaleSession(started + repo.STALE_AFTER + 1)
    expect((await db.sessions.get(id))?.deletedAt).not.toBeNull()
  })
})

describe('garde-fous', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('ferme une séance oubliée avant d en démarrer une nouvelle', async () => {
    const old = await repo.startSession(null)
    await repo.logSet(old, 'chest-press', { weight: 60, reps: 10, effort: null, note: '' })
    // La séance et sa série datent d'il y a plus de six heures.
    await db.sets.toCollection().modify((s) => {
      s.doneAt -= repo.STALE_AFTER + 60_000
    })
    await db.sessions.toCollection().modify((s) => {
      s.startedAt -= repo.STALE_AFTER + 120_000
    })
    const fresh = await repo.startSession(null)
    expect(fresh).not.toBe(old)
    expect((await db.sessions.get(old))?.endedAt).toBeTypeOf('number')
  })

  it('refuse l exemple dès qu une vraie pesée existe', async () => {
    await repo.logBodyWeight(74, '2026-11-09')
    expect(await hasData()).toBe(true)
    await expect(loadDemo()).rejects.toThrow()
    expect((await db.bodyweights.get('poids-2026-11-09'))?.kg).toBe(74)
  })
})
