import { describe, expect, it } from 'vitest'
import { buscarFatos, fatoPorId, rotulo, validarFatos, type BuscaFatos } from './index'
import { anoDe } from './schema'
import { fatosDoDia, limparDiario, VISTOS_CULTURA_PATH } from './diario'
import catalogo from '../../../data/rpg/cultura/de-freiburg.json'

const base: BuscaFatos = { lingua: 'de', cidade: 'freiburg', n: 200, seed: 'teste' }
const ids = (q: Partial<BuscaFatos> = {}) => buscarFatos({ ...base, ...q }).map(f => f.id)
const casamento = fatoPorId('fato-fr-baechle-casamento')!
const copia = () => JSON.parse(JSON.stringify(catalogo))

describe('camada cultural curada de Freiburg', () => {
  it('valida todo o catálogo no check, inclusive fontes, período, mapa e calendário', () => {
    expect(catalogo.length).toBeGreaterThanOrEqual(35)
    expect(catalogo.every(f => f.id.startsWith('fato-fr-'))).toBe(true)
    expect(validarFatos()).toEqual([])
    expect(catalogo.some(f => 'acervo' in f)).toBe(true)
  })

  it('separa tradição, lenda, hipótese, fato e ficção, inclusive na fala', () => {
    expect(casamento.classe).toBe('tradicao')
    expect(casamento.de).toMatch(/Spruch/)
    expect(casamento.pt).toMatch(/ditado/)
    expect(fatoPorId('fato-fr-schwabentor-mercador')?.classe).toBe('lenda')
    expect(fatoPorId('fato-fr-baechle-origem')?.classe).toBe('hipotese')
    expect(['documentado', 'tradicao', 'lenda', 'hipotese', 'ficcao'].map(c => rotulo(c as Parameters<typeof rotulo>[0])))
      .toEqual(['Fato documentado', 'Tradição', 'Lenda', 'Hipótese', 'Ficção do jogo'])
  })

  it('rejeita lote inválido e fontes insuficientes para documentado', () => {
    const f = copia()[0]
    expect(validarFatos([f, f]).join(' ')).toMatch(/duplicado/)
    expect(validarFatos([{ ...f, fontes: [] }]).join(' ')).toMatch(/sem fonte/)
    expect(validarFatos([{ ...f, classe: undefined }]).join(' ')).toMatch(/classe/)
    expect(validarFatos([{ ...f, classe: 'ficcao' }]).join(' ')).toMatch(/classe/)
    expect(validarFatos([{ ...f, lugares: [{ id: 'loja-inventada', nome: 'Freiburg' }] }]).join(' ')).toMatch(/lugar inexistente/)
    expect(validarFatos([{ ...f, calendario: ['fasnet-inventada', '02-30'] }]).join(' ')).toMatch(/calendário inexistente/)
    expect(validarFatos([{ ...f, periodo: { de: '2026-02-30', ate: '2026-02-30', precisao: 'data' } }]).join(' ')).toMatch(/período inválido/)
    expect(validarFatos([{ ...f, periodo: { de: 2000, ate: 1845, precisao: 'intervalo' } }]).join(' ')).toMatch(/invertido/)
    expect(validarFatos([{ ...casamento, classe: 'documentado', fontes: casamento.fontes.map(s => ({ ...s, tipo: 'referencia' })) }]).join(' ')).toMatch(/fonte institucional/)
    expect(validarFatos([{ ...f, fontes: [{ ...f.fontes[0], url: 'javascript:void(0)' }] }]).join(' ')).toMatch(/URL/)
    expect(validarFatos([{ ...f, fontes: [{ ...f.fontes[0], verificacao: 'indisponivel' }] }]).join(' ')).toMatch(/certeza baixa/)
    expect(validarFatos([{ ...f, acervo: { url: 'https://example.com/' } }]).join(' ')).toMatch(/acervo sem direitos/)
  })

  it('recupera por lugar (ID ou nome), tema, classe e exclusões; nunca mistura cidade/idioma', () => {
    expect(ids({ lugar: 'gerberau', tema: 'agua', classe: 'tradicao' })).toContain(casamento.id)
    expect(ids({ lugar: 'gerberau', tema: 'água', excluir: [casamento.id] })).not.toContain(casamento.id)
    expect(ids({ lugar: 'Martinstor', tema: 'fotografia' })).toContain('fato-fr-martinstor-reforma')
    expect(ids({ tema: 'ofícios', lugar: ['muensterplatz', 'werkstatt'], classe: 'tradicao' })).toContain('fato-fr-walz-andanca')
    expect(ids({ lingua: 'fr' })).toEqual([])
    expect(ids({ cidade: 'strasbourg' })).toEqual([])
    expect(ids({ cidade: 'de-altstadt' })).toEqual(ids())
    expect(fatoPorId(casamento.id, 'fr', 'freiburg')).toBeUndefined()
    expect(ids({ nivel: 'A2' }).every(id => fatoPorId(id)?.nivel === 'A2')).toBe(true)
  })

  it('a semente é reprodutível; as janelas móveis de Fasnet e de Natal têm prioridade', () => {
    const fasnet = { data: '2027-02-08', seed: '2027-02-08', n: 2 }
    const natal = { data: '2026-12-05', seed: '2026-12-05', n: 2 }
    expect(ids(fasnet)).toEqual(ids(fasnet))
    expect(ids(fasnet).every(id => id.startsWith('fato-fr-fasnet-'))).toBe(true)
    expect(ids(natal).every(id => id.startsWith('fato-fr-advento-'))).toBe(true)
    expect(ids({ data: natal.data, tema: 'fasnet' })).toEqual([])
    expect(ids({ data: '2027-03-01', tema: 'fasnet' })).toEqual([])
    expect(ids({ data: '2027-07-30', n: 1 })).toEqual(['fato-fr-trem-1845'])
    // domingo sem feira: não inventar abertura; o contexto histórico do mercado continua recuperável.
    expect(ids({ data: '2027-06-06' })).not.toContain('fato-fr-markt-semana')
    expect(ids({ data: '2027-06-06' })).toContain('fato-fr-muenster-brotmasse')
    expect(ids({ data: 'não é uma data' })).toEqual([])
    expect(ids({ n: 0 })).toEqual([])
  })

  it('impede anacronismos: o limite superior e a época em que o conhecimento foi atestado contam', () => {
    const antigos = buscarFatos({ ...base, anoDaCena: 1845, incluirSensiveis: true })
    expect(antigos.length).toBeGreaterThan(10)
    expect(antigos.every(f => anoDe(f.periodo.ate) <= 1845 && (f.conhecidoDesde || 0) <= 1845)).toBe(true)
    expect(antigos.map(f => f.id)).toContain('fato-fr-trem-1845')
    for (const id of ['martinstor-reforma', 'baechle-beira-rua', 'baechle-casamento', 'baechle-origem', 'muenster-cores', 'universidade-mulheres', 'bombardeio-1944', 'arquivo-catalogo']) {
      expect(antigos.map(f => f.id)).not.toContain('fato-fr-' + id)
    }
    expect(ids({ anoDaCena: 1845, data: '1845-07-29', tema: 'ferrovia' })).toEqual([])
    expect(ids({ anoDaCena: 1845, data: '1845-07-30', tema: 'ferrovia' })).toEqual(['fato-fr-trem-1845'])
    expect(ids({ anoDaCena: 1317, lugar: 'muensterplatz' })).not.toContain('fato-fr-muenster-brotmasse')
  })

  it('só recupera memória de violência por opt-in explícito', () => {
    expect(ids({ tema: 'guerra', data: '2026-11-27' })).toEqual([])
    expect(ids({ tema: 'guerra', incluirSensiveis: true, data: '2026-11-27', n: 1 })).toEqual(['fato-fr-bombardeio-1944'])
    expect(ids({ incluirSensiveis: true, anoDaCena: 1845, tema: 'perseguição' })).toEqual([])
  })
})

describe('lembranças da Cidade', () => {
  const q = { lingua: 'de', cidade: 'freiburg', lugares: ['gerberau'], nivel: 'A2' as const, data: new Date(2026, 11, 5, 10) }

  it('acerta o evento do dia e o lugar ocupado, mantém os mesmos IDs no dia e varia amanhã', () => {
    const a = fatosDoDia(q)
    expect(a.fatos[0].temas).toContain('advento')
    expect(a.fatos[1].lugares.some(l => l.id === 'gerberau')).toBe(true)
    const b = fatosDoDia({ ...q, lugares: ['archiv'] }, a.registro)
    expect(b.registro).toBe(a.registro)
    expect(b.fatos.map(f => f.id)).toEqual(a.registro.hoje)
    const c = fatosDoDia({ ...q, data: new Date(2026, 11, 6, 12) }, b.registro)
    expect(c.fatos[0].temas).toContain('advento')
    expect(c.registro.hoje.some(id => a.registro.hoje.includes(id))).toBe(false)
    expect(c.registro.vistos).toHaveLength(4)
    const carnaval = fatosDoDia({ ...q, data: new Date(2027, 1, 8, 11) }, c.registro)
    expect(carnaval.fatos[0].temas).toContain('fasnet')
    expect(carnaval.fatos[1].lugares.some(l => l.id === 'gerberau')).toBe(true)
    expect(carnaval.registro.vistos).toHaveLength(6)
  })

  it('quando esgota o catálogo continua mostrando conteúdo em vez de punir ausência', () => {
    const todos = ids()
    const a = fatosDoDia(q, { dia: '2025-02-01', hoje: [], vistos: todos })
    expect(a.fatos).toHaveLength(2)
    expect(new Set(a.registro.hoje).size).toBe(2)
    expect(a.registro.vistos).toHaveLength(todos.length)
    expect(a.registro.vistos.slice(-2)).toEqual(a.registro.hoje)
  })

  it('limpa saves incompletos, separa catálogos e preserva o caminho do save', () => {
    expect(VISTOS_CULTURA_PATH).toBe('rpg/cultura/vistos')
    expect(limparDiario(null)).toEqual({ cidades: {} })
    expect(limparDiario({ cidades: { 'de-freiburg': { dia: '2026-12-05', hoje: [casamento.id, casamento.id, 3], vistos: [casamento.id, null] }, errado: null } }))
      .toEqual({ cidades: { 'de-freiburg': { dia: '2026-12-05', hoje: [casamento.id], vistos: [casamento.id] } } })
    expect(fatosDoDia({ ...q, lingua: 'fr' }).fatos).toEqual([])
  })
})
