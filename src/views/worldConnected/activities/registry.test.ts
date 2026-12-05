import { describe, expect, it } from 'vitest'
import { APOTHEKE_ID, APOTHEKERIN_ID, HOURS_ID } from '../../../lib/world/regions/interiors/apotheke'
import { activityFor } from './registry'

describe('atividades ambientais por lugar e alvo', () => {
  it('registra a conversa e a placa da Apotheke sem vazar para outros lugares', () => {
    expect(activityFor(APOTHEKE_ID, APOTHEKERIN_ID)).toMatchObject({ prompt: 'Falar', Panel: expect.anything() })
    expect(activityFor(APOTHEKE_ID, HOURS_ID)).toMatchObject({ prompt: 'Ler placa', Panel: expect.anything() })
    expect(activityFor('de-altstadt', APOTHEKERIN_ID)).toBeUndefined()
    expect(activityFor(APOTHEKE_ID, 'nunca')).toBeUndefined()
    expect(activityFor(APOTHEKE_ID, 'constructor')).toBeUndefined()
  })
})
