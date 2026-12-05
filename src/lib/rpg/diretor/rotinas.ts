// Uma rotina por pessoa, usada pelo compositor, pela Cidade e por Pessoas.
import { ROTINAS, paradeiro, type Rotina } from '../routines'
import { RESIDENTES } from '../residentes'
export const ROTINA_JORIS: Rotina = {
  npc: 'dir-joris-beck', folga: { lugar: 'cafe', faz: 'tomando café e anotando nomes no caderno de viagem' },
  blocos: [
    { dias: [2, 4, 6], de: '08:00', ate: '13:00', lugar: 'muensterplatz', faz: 'mostrando amostras de encaixe com autorização de uma banca', evento: 'muenstermarkt' },
    { dias: [1, 3, 5], de: '08:00', ate: '15:00', lugar: 'werkstatt', faz: 'consertando a própria caixa com sobras de madeira, convidado pela Sommer' },
    { dias: [0, 1, 2, 3, 4, 5, 6], de: '15:00', ate: '18:00', lugar: 'gerberau', faz: 'passeando a pé, reparando em como as pessoas carregam as coisas' },
  ],
}
export const ROTINA_IRIS: Rotina = {
  npc: 'dir-iris-bender', folga: { lugar: 'cafe', faz: 'legendando esboços com um lápis sempre mal apontado' },
  blocos: [
    { dias: [0, 1, 3, 5], de: '08:00', ate: '14:30', lugar: 'muensterplatz', faz: 'observando a direção das gárgulas do Münster do chão' },
    { dias: [2, 4, 6], de: '08:00', ate: '14:30', lugar: 'cafe', faz: 'passando esboços para o caderno e conferindo o que esqueceu' },
    { dias: [0, 1, 2, 3, 4, 5, 6], de: '14:30', ate: '18:30', lugar: 'stadtgarten', faz: 'desenhando a partir de anotações, na ponta do banco' },
  ],
}
export const ROTINAS_DIRETOR = [ROTINA_JORIS, ROTINA_IRIS]
export const ROTINAS_CIDADE = [...ROTINAS, ...RESIDENTES.map(r => r.rotina), ...ROTINAS_DIRETOR]
export const paradeiroCidade = (id: string, d: Date) => {
  const r = ROTINAS_CIDADE.find(x => x.npc === id)
  return r ? paradeiro(r, d) : null
}
