// Testes do núcleo determinístico de vida dos moradores (RPG-03 / issue #388):
// 1) Passagem de tempo (relógio do jogo + lugar certo em 4 horários)
// 2) Memória persistida após recarregar (db simulado, limites, saneamento, saudações e relações)
// 3) Contrato do elenco (≥ 20 NPCs, ids/nomes únicos, LUGARES, 24h×7d, manhã vs noite na praça, determinismo)
import { beforeEach, describe, expect, it, vi } from 'vitest'

const fakeDb = new Map<string, unknown>()
vi.mock('../../store', () => ({
  get: async (path: string) =>
    fakeDb.has(path) && fakeDb.get(path) !== undefined ? JSON.parse(JSON.stringify(fakeDb.get(path))) : null,
  idle: async () => {},
  flushDelayed: () => {},
  setNow: async (path: string, data: unknown) => {
    fakeDb.set(path, JSON.parse(JSON.stringify(data)))
    return true
  },
}))

import { eventById } from '../calendar'
import { RESIDENTES } from '../residentes'
import { LUGARES, ROTINAS, ondeEsta, paradeiro, quemEstaEm } from '../routines'
import { WORLD_NPCS } from '../stories'
import { LANG_COLS } from '../../sync'
import { ANCORAS_FREIBURG, RESIDENTES_FREIBURG, NOVOS_FREIBURG } from '../../../data/rpg/npcs/de-freiburg'
import {
  MAX_FAVORES,
  MAX_PRESENTES,
  agoraDoJogo,
  agruparPorLugar,
  apresentar,
  avancar,
  cleanMemoriaMundo,
  cleanRelogio,
  comentaSobre,
  descreverAvanco,
  elenco,
  esperarAte,
  formatarHora,
  idiomasComElenco,
  loadEstadoNpc,
  loadMemoria,
  loadRelogio,
  memoriaDe,
  memoriaPath,
  memoriaVazia,
  moradorPorId,
  ondeEstaMorador,
  ondeEstao,
  proximaAparicao,
  quemEstaNo,
  registrarConversa,
  registrarFavor,
  registrarPresente,
  relacoesDe,
  relogioInicial,
  relogioPath,
  saudacao,
  saveMemoria,
  saveRelogio,
  voltarAHoraReal,
} from './index'

const D = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min, 0, 0)

describe('passagem de tempo e relógio do jogo', () => {
  it('coloca âncoras, residente e novos no lugar certo em 4 horários do mesmo dia via avancar/esperarAte', () => {
    // Quinta-feira 10/12/2026 (dia útil de feira + Stammtisch à noite), hora real fixa às 06:00.
    const agoraReal = D(2026, 12, 10, 6, 0)

    let rel = relogioInicial()
    // 1) 07:00 via avancar (+60 min)
    rel = avancar(rel, 60)
    const t0700 = agoraDoJogo(rel, agoraReal)
    expect(formatarHora(t0700)).toBe('07:00')

    // 2) 12:45 via esperarAte('12:45')
    rel = esperarAte(rel, agoraReal, '12:45')
    const t1245 = agoraDoJogo(rel, agoraReal)
    expect(formatarHora(t1245)).toBe('12:45')

    // 3) 17:00 via avancar (+255 min)
    rel = avancar(rel, 255)
    const t1700 = agoraDoJogo(rel, agoraReal)
    expect(formatarHora(t1700)).toBe('17:00')

    // 4) 21:00 via esperarAte('21:00')
    rel = esperarAte(rel, agoraReal, '21:00')
    const t2100 = agoraDoJogo(rel, agoraReal)
    expect(formatarHora(t2100)).toBe('21:00')

    // Todos no mesmo dia de jogo (2026-12-10)
    for (const t of [t0700, t1245, t1700, t2100]) {
      expect([t.getFullYear(), t.getMonth() + 1, t.getDate()]).toEqual([2026, 12, 10])
    }

    const lugarEm = (id: string, d: Date) => {
      const p = ondeEstao('de', d).find(x => x.npc === id)
      expect(p, id).toBeDefined()
      return { lugar: p!.lugar.id, trabalhando: p!.trabalhando }
    }

    // Âncora 1: Herr Brandt (casa → antiquariat → antiquariat → weinstube no Stammtisch)
    expect([t0700, t1245, t1700, t2100].map(t => lugarEm('herr-brandt', t))).toEqual([
      { lugar: 'casa', trabalhando: false },
      { lugar: 'antiquariat', trabalhando: true },
      { lugar: 'antiquariat', trabalhando: true },
      { lugar: 'weinstube', trabalhando: true },
    ])

    // Âncora 2: Frau Sommer (folga na oficina → Lange Rote na feira → bancada → folga na oficina)
    expect([t0700, t1245, t1700, t2100].map(t => lugarEm('frau-sommer', t))).toEqual([
      { lugar: 'werkstatt', trabalhando: false },
      { lugar: 'muensterplatz', trabalhando: true },
      { lugar: 'werkstatt', trabalhando: true },
      { lugar: 'werkstatt', trabalhando: false },
    ])

    // Residente: Lena Vogt (WG → WG → WG → Weinstube com a turma às quintas)
    expect([t0700, t1245, t1700, t2100].map(t => lugarEm('cidade-res-vogt', t))).toEqual([
      { lugar: 'casa', trabalhando: false },
      { lugar: 'casa', trabalhando: false },
      { lugar: 'casa', trabalhando: false },
      { lugar: 'weinstube', trabalhando: true },
    ])

    // Novo 1: Hannah Becker (4 lugares diferentes: casa → café → Stadtgarten → Münsterplatz à noite)
    expect([t0700, t1245, t1700, t2100].map(t => lugarEm('hannah-becker', t))).toEqual([
      { lugar: 'casa', trabalhando: false },
      { lugar: 'cafe', trabalhando: true },
      { lugar: 'stadtgarten', trabalhando: true },
      { lugar: 'muensterplatz', trabalhando: true },
    ])

    // Novo 2: Amir Farahani (4 lugares diferentes: casa → Gerberau → Schlossberg → café à noite)
    expect([t0700, t1245, t1700, t2100].map(t => lugarEm('amir-farahani', t))).toEqual([
      { lugar: 'casa', trabalhando: false },
      { lugar: 'gerberau', trabalhando: true },
      { lugar: 'schlossberg', trabalhando: true },
      { lugar: 'cafe', trabalhando: true },
    ])

    // Date devolvida por agoraDoJogo entra direto em ondeEsta, paradeiro e quemEstaEm existentes
    expect(ondeEsta('herr-brandt', t2100)!.lugar.id).toBe('weinstube')
    expect(paradeiro(moradorPorId('hannah-becker')!.rotina, t2100).lugar.id).toBe('muensterplatz')
    expect(quemEstaEm(t1245).muensterplatz.some(p => p.npc === 'frau-sommer')).toBe(true)
  })

  it('esperarAte suporta manha/tarde/noite, vira o dia quando já passou e voltarAHoraReal zera o avanço', () => {
    const base = D(2026, 12, 8, 8, 15)
    let st = esperarAte(relogioInicial(), base, 'manha')
    expect(formatarHora(agoraDoJogo(st, base))).toBe('09:00')
    expect(agoraDoJogo(st, base).getDate()).toBe(8)

    st = esperarAte(st, base, 'tarde')
    expect(formatarHora(agoraDoJogo(st, base))).toBe('15:00')
    expect(agoraDoJogo(st, base).getDate()).toBe(8)

    st = esperarAte(st, base, 'noite')
    expect(formatarHora(agoraDoJogo(st, base))).toBe('20:30')
    expect(agoraDoJogo(st, base).getDate()).toBe(8)

    // Já estamos às 20:30: esperarAte('manha') vai para as 09:00 do dia seguinte
    st = esperarAte(st, base, 'manha')
    expect(formatarHora(agoraDoJogo(st, base))).toBe('09:00')
    expect(agoraDoJogo(st, base).getDate()).toBe(9)
    expect(descreverAvanco(st.avancoMin)).toMatch(/^\+/)

    // Voltar à hora real zera o deslocamento
    const zerado = voltarAHoraReal()
    expect(zerado).toEqual({ avancoMin: 0 })
    expect(agoraDoJogo(zerado, base).getTime()).toBe(base.getTime())
    expect(descreverAvanco(zerado.avancoMin)).toBe('hora real')

    // Entradas inválidas não quebram o relógio
    expect(esperarAte(st, base, '99:99')).toEqual(st)
    expect(avancar(st, -30)).toEqual(st)
    expect(avancar(st, Number.NaN)).toEqual(st)
  })

  it('esperarAte lida corretamente quando a hora real tem segundos não zerados', () => {
    const comSegundos = new Date(2026, 11, 8, 7, 0, 37, 500)
    const st = esperarAte(relogioInicial(), comSegundos, '09:00')
    const d = agoraDoJogo(st, comSegundos)
    expect([d.getHours(), d.getMinutes()]).toEqual([9, 0])
  })

  it('proximaAparicao funciona para âncoras, residentes e moradores novos', () => {
    const sabadoNoite = D(2026, 12, 5, 22, 30)
    const proxHannah = proximaAparicao('hannah-becker', 'muensterplatz', sabadoNoite, 'de')
    expect(proxHannah).not.toBeNull()
    expect([proxHannah!.getDay(), proxHannah!.getHours(), proxHannah!.getMinutes()]).toEqual([0, 19, 30])
    expect(proximaAparicao('nao-existe', 'muensterplatz', sabadoNoite)).toBeNull()
  })

  it('proximaAparicao exclui visitas sazonais fora da janela e blocos inativos com mesma folga', () => {
    // Caso exato de regressão: fora do Weihnachtsmarkt, Toni Wehrle não está na cidade nem em bloco ativo
    expect(proximaAparicao('toni-wehrle', 'rathausplatz', D(2027, 3, 10, 9), 'de')).toBeNull()

    // Dentro do Weihnachtsmarkt, devolve o próximo bloco ativo no Rathausplatz
    const emTemporada = proximaAparicao('toni-wehrle', 'rathausplatz', D(2026, 12, 8, 9), 'de')
    expect(emTemporada).toEqual(D(2026, 12, 8, 10, 0))

    // Quando o mercado de Natal abre dentro da janela de 8 dias (20/11), encontra a estreia
    const antesDaAbertura = proximaAparicao('toni-wehrle', 'rathausplatz', D(2026, 11, 15, 9), 'de')
    expect(antesDaAbertura).toEqual(D(2026, 11, 20, 10, 0))

    // No último dia do mercado após o início do bloco, não há nova aparição nos próximos 8 dias
    expect(proximaAparicao('toni-wehrle', 'rathausplatz', D(2026, 12, 23, 15), 'de')).toBeNull()

    // Morador comum cuja folga coincide com o lugar de um bloco de evento inativo não gera falso positivo
    const base = moradorPorId('toni-wehrle', 'de')!
    const semEventoVisitante = { ...base, visitanteEvento: undefined }
    expect(proximaAparicao(semEventoVisitante, 'rathausplatz', D(2027, 3, 10, 9))).toBeNull()

    // Visitante sazonal com bloco sem filtro de evento também é ignorado fora da janela do visitante
    const visitanteComBlocoLivre = {
      ...base,
      rotina: {
        ...base.rotina,
        blocos: [{ dias: [0, 1, 2, 3, 4, 5, 6], de: '18:00', ate: '20:00', lugar: 'cafe', faz: 'tomando café' }],
      },
    }
    expect(proximaAparicao(visitanteComBlocoLivre, 'cafe', D(2027, 3, 10, 9))).toBeNull()
  })
})

describe('memória persistida após recarregar, limites, saudações e relações', () => {
  beforeEach(() => {
    fakeDb.clear()
  })

  it('grava relógio e memória por idioma e recupera intactos ao reler do zero', async () => {
    const dia = '2026-12-08'
    let rel = avancar(relogioInicial(), 180)
    let mem = memoriaVazia()
    mem = apresentar(mem, 'frau-yilmaz', 'Caio')
    mem = registrarFavor(mem, 'frau-yilmaz', 'ajudou a carregar as caixas de maçã', dia)
    mem = registrarPresente(mem, 'frau-yilmaz', { item: 'ervas frescas', rotulo: 'ervas frescas' }, dia)
    mem = registrarConversa(mem, 'frau-yilmaz', 'colheita de outono', dia)

    await saveRelogio('de', rel, 0)
    await saveMemoria('de', mem, 0)

    expect(fakeDb.has(relogioPath('de'))).toBe(true)
    expect(fakeDb.has(memoriaPath('de'))).toBe(true)
    expect(relogioPath('de')).toBe('l-de/rpg/npc/relogio')
    expect(memoriaPath('de')).toBe('l-de/rpg/npc/memoria')

    // Simula recarga relendo do banco
    const recarregado = await loadEstadoNpc('de')
    expect(recarregado.relogio).toEqual({ avancoMin: 180 })
    const mYilmaz = memoriaDe(recarregado.memoria, 'frau-yilmaz')
    expect(mYilmaz.nomeJogador).toBe('Caio')
    expect(mYilmaz.favores).toHaveLength(1)
    expect(mYilmaz.favores[0].descricao).toBe('ajudou a carregar as caixas de maçã')
    expect(mYilmaz.presentes).toHaveLength(1)
    expect(mYilmaz.presentes[0]).toMatchObject({ item: 'ervas frescas', gostou: true, dia })
    expect(mYilmaz.ultimaConversa).toEqual({ dia, assunto: 'colheita de outono' })
    expect(mYilmaz.encontros).toBe(4)

    // Isolamento por idioma: outro idioma continua limpo
    expect(await loadRelogio('es')).toEqual(relogioInicial())
    expect(await loadMemoria('es')).toEqual(memoriaVazia())
  })

  it('respeita o limite de favores e presentes: os mais antigos saem', async () => {
    let mem = memoriaVazia()
    for (let i = 1; i <= MAX_FAVORES + 3; i++) {
      mem = registrarFavor(mem, 'herr-brandt', { id: `fav-${i}`, descricao: `favor ${i}` }, `2026-12-${String(i).padStart(2, '0')}`)
    }
    for (let i = 1; i <= MAX_PRESENTES + 2; i++) {
      mem = registrarPresente(mem, 'herr-brandt', `item-${i}`, `2026-12-${String(i).padStart(2, '0')}`)
    }

    await saveMemoria('de', mem, 0)
    const lida = await loadMemoria('de')
    const m = memoriaDe(lida, 'herr-brandt')
    expect(m.favores).toHaveLength(MAX_FAVORES)
    expect(m.favores[0].id).toBe('fav-4')
    expect(m.favores[m.favores.length - 1].id).toBe(`fav-${MAX_FAVORES + 3}`)

    expect(m.presentes).toHaveLength(MAX_PRESENTES)
    expect(m.presentes[0].item).toBe('item-3')
    expect(m.presentes[m.presentes.length - 1].item).toBe(`item-${MAX_PRESENTES + 2}`)
  })

  it('entrada corrompida no save vira estado vazio/saneado sem lançar erro', async () => {
    for (const lixo of [null, undefined, 'corrompido', 42, [1, 2], { v: 1, npcs: 'invalido' }]) {
      fakeDb.set(memoriaPath('de'), lixo)
      fakeDb.set(relogioPath('de'), lixo)
      expect(await loadMemoria('de')).toEqual(memoriaVazia())
      expect(await loadRelogio('de')).toEqual(relogioInicial())
    }

    fakeDb.set(memoriaPath('de'), {
      v: 99,
      npcs: {
        '': { nomeJogador: 'Ignorado' },
        lixo: null,
        'frau-sommer': {
          nomeJogador: '  Ana  ',
          encontros: -5,
          favores: [
            { id: 'ok', descricao: 'trouxe óleo', dia: '2026-12-01' },
            { id: 'ruim', descricao: 'sem data', dia: 'ontem' },
            123,
          ],
          presentes: [{ item: 'chá preto', gostou: true, dia: '2026-12-02' }, null],
          ultimaConversa: { dia: 'invalido', assunto: 'x' },
          ultimoEvento: 'desconhecido',
        },
      },
    })
    const saneado = await loadMemoria('de')
    expect(Object.keys(saneado.npcs)).toEqual(['frau-sommer'])
    expect(saneado.npcs['frau-sommer']).toEqual({
      nomeJogador: 'Ana',
      encontros: 0,
      favores: [{ id: 'ok', descricao: 'trouxe óleo', dia: '2026-12-01' }],
      presentes: [{ item: 'chá preto', gostou: true, dia: '2026-12-02' }],
    })

    expect(cleanRelogio({ avancoMin: Number.POSITIVE_INFINITY })).toEqual({ avancoMin: 0 })
    expect(cleanMemoriaMundo('nope')).toEqual(memoriaVazia())
  })

  it('saudacao muda com o que o morador lembra: primeira vez, nome, favor e presente', () => {
    const npc = moradorPorId('hannah-becker', 'de')!
    const noite = D(2026, 12, 8, 20, 30)

    // 1) Primeira vez
    const s1 = saudacao(npc, memoriaVazia(), noite)
    expect(s1.motivo).toBe('primeira-vez')
    expect(s1.de).toContain('Guten Abend')
    expect(s1.de).toContain('Hannah Becker')
    expect(s1.pt).toContain('Boa noite')

    // 2) Lembra o nome
    let mem = apresentar(memoriaVazia(), npc.id, 'Caio')
    const s2 = saudacao(npc, mem, noite)
    expect(s2.motivo).toBe('nome')
    expect(s2.de).toContain('Caio')
    expect(s2.pt).toContain('Caio')

    // 3) Agradece favor
    mem = registrarFavor(mem, npc.id, 'segurou a estante de partituras no vento', '2026-12-08')
    const s3 = saudacao(npc, mem, noite)
    expect(s3.motivo).toBe('favor')
    expect(s3.de).toContain('Hilfe')
    expect(s3.de).toContain('Caio')
    expect(s3.pt).toContain('segurou a estante de partituras')

    // 4) Comenta presente (preferido!)
    mem = registrarPresente(mem, npc.id, 'chá de ervas', '2026-12-08', npc)
    const s4 = saudacao(npc, mem, noite)
    expect(s4.motivo).toBe('presente')
    expect(s4.de).toContain('Geschenk')
    expect(s4.pt).toContain('chá de ervas')
    expect(s4.pt).toContain('gosto muito')
  })

  it('comentaSobre: conhecido comenta deterministicamente favor ou presente feito a alguém da relação', () => {
    const yilmaz = moradorPorId('frau-yilmaz', 'de')!
    const meier = moradorPorId('herr-meier', 'de')!
    const kuhn = moradorPorId('cidade-res-kuhn', 'de')!

    let mem = memoriaVazia()
    expect(comentaSobre(meier, mem)).toBeNull()

    // Favor para Frau Yilmaz -> Herr Meier (colega de banca) fica sabendo e comenta; Herr Kuhn (sem relação direta) não.
    mem = registrarFavor(mem, yilmaz.id, 'ajudou a montar a barraca de frutas', '2026-12-08')
    const c1 = comentaSobre(meier, mem)
    expect(c1).not.toBeNull()
    expect(c1!.sobreNpc).toBe('frau-yilmaz')
    expect(c1!.motivo).toBe('favor')
    expect(c1!.de).toContain('Frau Yilmaz')
    expect(c1!.pt).toContain('ajudou a montar a barraca')
    expect(comentaSobre(kuhn, mem)).toBeNull()

    // Determinismo: chamada repetida devolve exatamente a mesma saída
    expect(comentaSobre(meier, mem)).toEqual(c1)

    // Presente mais recente para outro conhecido do Herr Meier (Herr Brandt) passa à frente
    mem = registrarPresente(mem, 'herr-brandt', 'cartões-postais antigos', '2026-12-09')
    const c2 = comentaSobre(meier, mem)
    expect(c2).not.toBeNull()
    expect(c2!.sobreNpc).toBe('herr-brandt')
    expect(c2!.motivo).toBe('presente')
    expect(c2!.de).toContain('Herr Brandt')
  })
})

describe('contrato do elenco de Freiburg e determinismo', () => {
  const todos = elenco('de')
  const ids = new Set(todos.map(m => m.id))

  it('reúne ≥ 20 NPCs (17 existentes + ≥ 6 novos), sem colisão de ids ou nomes', () => {
    expect(todos.length).toBeGreaterThanOrEqual(23)
    expect(NOVOS_FREIBURG.length).toBeGreaterThanOrEqual(6)
    expect(ids.size).toBe(todos.length)

    // Nomes únicos no elenco
    const nomes = todos.map(m => m.nome)
    expect(new Set(nomes).size).toBe(nomes.length)

    // Todos os 11 de ROTINAS e 6 de RESIDENTES presentes com mesmo id, nome e rotina
    for (const a of ANCORAS_FREIBURG) {
      const r = ROTINAS.find(r => r.npc === a.id)!
      const m = moradorPorId(r.npc, 'de')
      expect(m, r.npc).toBeDefined()
      expect(m!.nome).toBe(WORLD_NPCS[r.npc].nome)
      expect(m!.rotina).toBe(r)
    }
    for (const a of RESIDENTES_FREIBURG) {
      const res = RESIDENTES.find(r => r.id === a.id)!
      const m = moradorPorId(res.id, 'de')
      expect(m, res.id).toBeDefined()
      expect(m!.nome).toBe(res.nome)
      expect(m!.rotina).toBe(res.rotina)
    }

    // Novos moradores não colidem com WORLD_NPCS, RESIDENTES nem moradores do mundo 3D
    const mundo3d = new Set(['Frau Lindner', 'Frau Kranz', 'Frau Albers', 'Dr. Weber', 'Dr. Ruiz'])
    const nomesExistentes = new Set([
      ...Object.values(WORLD_NPCS).map(n => n.nome),
      ...RESIDENTES.map(r => r.nome),
      ...mundo3d,
    ])
    for (const novo of NOVOS_FREIBURG) {
      expect(WORLD_NPCS[novo.id], novo.id).toBeUndefined()
      expect(RESIDENTES.some(r => r.id === novo.id), novo.id).toBe(false)
      expect(nomesExistentes.has(novo.nome), novo.nome).toBe(false)
    }
  })

  it('parametriza por idioma/região e devolve vazio sem quebrar para idiomas sem elenco', () => {
    expect(idiomasComElenco()).toContain('de')
    expect(elenco('de', 'de-altstadt')).toHaveLength(todos.length)
    expect(elenco('de', 'de-freiburg')).toHaveLength(todos.length)
    expect(elenco('de', 'regiao-inexistente')).toEqual([])
    expect(elenco('es')).toEqual([])
    expect(elenco('ja')).toEqual([])
    expect(elenco('ar')).toEqual([])
    expect(ondeEstao('ja', D(2026, 12, 8, 9))).toEqual([])
    expect(quemEstaNo('muensterplatz', D(2026, 12, 8, 9), 'ja')).toEqual([])
  })

  it('todo NPC tem ficha completa, lugares válidos em LUGARES, relações existentes e 3+ falas', () => {
    for (const m of todos) {
      expect(m.profissao.trim().length, m.id).toBeGreaterThan(0)
      expect(m.personalidade.length, `${m.id} personalidade`).toBeGreaterThanOrEqual(2)
      expect(m.personalidade.length, `${m.id} personalidade`).toBeLessThanOrEqual(3)
      expect(m.objetivos.length, `${m.id} objetivos`).toBeGreaterThanOrEqual(2)
      expect(m.objetivos.length, `${m.id} objetivos`).toBeLessThanOrEqual(3)
      expect(m.relacoes.length, `${m.id} relacoes`).toBeGreaterThanOrEqual(1)
      expect(m.falas.length, `${m.id} falas`).toBeGreaterThanOrEqual(3)
      expect(m.preferencias.length, `${m.id} preferencias`).toBeGreaterThanOrEqual(1)

      for (const rel of m.relacoes) {
        expect(rel.com, `${m.id} -> ${rel.com}`).not.toBe(m.id)
        expect(ids.has(rel.com), `${m.id} aponta para id inexistente ${rel.com}`).toBe(true)
        expect(rel.nota.trim().length, `${m.id} nota relação`).toBeGreaterThan(0)
      }
      expect(relacoesDe(m.id, 'de')).toHaveLength(m.relacoes.length)

      for (const f of m.falas) {
        expect(f.de.trim().length, `${m.id} fala.de`).toBeGreaterThan(0)
        expect(f.pt.trim().length, `${m.id} fala.pt`).toBeGreaterThan(0)
        if (f.evento) expect(eventById(f.evento), `${m.id} evento ${f.evento}`).toBeDefined()
      }

      // Todos os lugares da rotina existem em LUGARES
      expect(LUGARES[m.rotina.folga.lugar], `${m.id} folga`).toBeDefined()
      if (m.rotina.trabalho) expect(LUGARES[m.rotina.trabalho], `${m.id} trabalho`).toBeDefined()
      for (const b of m.rotina.blocos) {
        expect(LUGARES[b.lugar], `${m.id} bloco ${b.lugar}`).toBeDefined()
      }
    }

    // Novos moradores têm blocos de dia (06h–18h) e de noite (18h+)
    for (const novo of NOVOS_FREIBURG) {
      const horasInicio = novo.rotina.blocos.map(b => Number(b.de.split(':')[0]))
      expect(horasInicio.some(h => h >= 6 && h < 18), `${novo.id} bloco dia`).toBe(true)
      expect(horasInicio.some(h => h >= 18), `${novo.id} bloco noite`).toBe(true)
    }

    // Relações simétricas são recíprocas entre os dois lados
    const simetricos = new Set(['amigo', 'colega', 'vizinho', 'rival', 'parceiro', 'familia', 'ex-aluno'])
    for (const m of todos) {
      for (const rel of m.relacoes) {
        if (!simetricos.has(rel.tipo)) continue
        const outro = moradorPorId(rel.com, 'de')!
        expect(
          outro.relacoes.some(r => r.com === m.id && r.tipo === rel.tipo),
          `relação simétrica ${m.id} (${rel.tipo}) <-> ${outro.id}`,
        ).toBe(true)
      }
    }

    // Visitante sazonal (Toni Wehrle): naCidade varia conforme a janela do evento, mantendo lugar válido
    const toni = moradorPorId('toni-wehrle', 'de')!
    expect(ondeEstaMorador(toni, D(2026, 12, 8, 15, 0)).naCidade).toBe(true)
    expect(ondeEstaMorador(toni, D(2027, 3, 10, 15, 0)).naCidade).toBe(false)
    expect(LUGARES[ondeEstaMorador(toni, D(2027, 3, 10, 15, 0)).lugar.id]).toBeDefined()
  })

  it('todo NPC tem lugar definido em qualquer hora (24 h × 7 dias)', () => {
    // Semana inteira de domingo 06/12/2026 a sábado 12/12/2026, das 00:00 às 23:00
    for (let dia = 6; dia <= 12; dia++) {
      for (let h = 0; h < 24; h++) {
        const d = D(2026, 12, dia, h, 0)
        const presencas = ondeEstao('de', d)
        expect(presencas).toHaveLength(todos.length)
        for (const p of presencas) {
          expect(LUGARES[p.lugar.id], `${p.npc} dia ${dia} ${h}h`).toBeDefined()
          expect(p.faz.trim().length, `${p.npc} faz`).toBeGreaterThan(0)
        }
      }
    }
  })

  it('a Münsterplatz tem conjuntos diferentes (e não vazios) de pessoas às 09:00 e às 20:30 em dia útil de feira', () => {
    for (const diaUtil of [8, 9, 10]) {
      const manha = quemEstaNo('muensterplatz', D(2026, 12, diaUtil, 9, 0), 'de').map(p => p.npc).sort()
      const noite = quemEstaNo('muensterplatz', D(2026, 12, diaUtil, 20, 30), 'de').map(p => p.npc).sort()
      expect(manha.length, `dia ${diaUtil} 09:00`).toBeGreaterThan(0)
      expect(noite.length, `dia ${diaUtil} 20:30`).toBeGreaterThan(0)
      expect(manha, `dia ${diaUtil}`).not.toEqual(noite)
    }
  })

  it('é determinístico: duas chamadas iguais produzem exatamente a mesma saída', () => {
    const d = D(2026, 12, 9, 20, 30)
    expect(ondeEstao('de', d)).toEqual(ondeEstao('de', d))
    expect(quemEstaNo('muensterplatz', d)).toEqual(quemEstaNo('muensterplatz', d))
    expect(agruparPorLugar('de', d)).toEqual(agruparPorLugar('de', d))
    const m = moradorPorId('frau-yilmaz', 'de')!
    expect(ondeEstaMorador(m, d)).toEqual(ondeEstaMorador(m, d))
    expect(saudacao(m, memoriaVazia(), d)).toEqual(saudacao(m, memoriaVazia(), d))
  })

  it('registra rpg/npc na lista de coleções do sync', () => {
    expect(LANG_COLS).toContain('rpg/npc')
  })
})
