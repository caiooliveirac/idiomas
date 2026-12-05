import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeEvent } from '../../events'
import { xpFor } from '../../game/economy'
import { emptyWorld, lembrar, lembranca } from '../bonds'
import { bonusClasse } from '../classes'
import { bandIx, hasChunk, unitById } from '../curriculum'
import { count, emptyInventory } from '../items'
import { ASSISTED_FROM, ajuda, nodeOf } from '../quest'
import { SKILLS_PATH, loadSkills, saveSkills } from '../save'
import { efetivos, nivel, praticar, praticarChave, type SkillLog } from '../skills'
import { MEMORIA_MUNDO, WORLD_CATALOG, storyOf } from '../stories'
import { validate } from '../validate'
import {
  ACOES_1845 as A, CANHOTO_1845, FONTES_1845, NOS_1845 as N, PISTAS_1845,
  QUEST_1845, REGISTRO_1845, VISITA_1845_PATH, acaoVisita1845, evento1845,
  loadVisita1845, novaVisita1845, opcoes1845, quest1845, revisitar1845, saveVisita1845, type Visita1845,
} from './historia-1845'
import {
  ACOES_1845_OFICIO as AO, DICA_TREINO_1845, ERRO_1845_OFICIO, EXTRATO_1845, LUGAR_ARQUIVO_LENZ,
  MEMORIA_CHAVES_1845, NOS_1845_OFICIO as NO, PISTAS_1845_OFICIO, SKILL_1845_OFICIO,
  TAREFA_1845_OFICIO, consequencia1845, marcarErroTarefa1845, motivoSkill1845, passagemTreino1845,
  FATO_1845_OFICIO, praticarVisita1845, resolverAcao1845Oficio, tarefa1845Assistida,
} from './historia-1845-oficio'

const docs = vi.hoisted(() => new Map<string, unknown>())
vi.mock('../../store', () => ({
  get: vi.fn(async (path: string) => structuredClone(docs.get(path) ?? null)),
  // como o store real: put devolve Promise<boolean> (saveSkills aguarda a gravação desde a #359)
  put: vi.fn(async (path: string, data: unknown) => { docs.set(path, structuredClone(data)); return true }),
  setNow: vi.fn(async (path: string, data: unknown) => { docs.set(path, structuredClone(data)) }),
}))

const def = quest1845()
const agora = Date.parse('2026-12-05T10:00:00Z')
const entra = (level: Visita1845['level'] = 'A0') => acaoVisita1845(def, novaVisita1845(def, level), A.entrar, {}, agora)

beforeEach(() => { docs.clear(); vi.clearAllMocks() })

describe('Peça de ofício no capítulo de 1845 (#301)', () => {
  it('passa no validador anti-softlock e mantém fala/tarefa coerentes em A0 e B1', () => {
    const rep = validate(def, WORLD_CATALOG)
    expect(rep.ok).toBe(true)
    expect(rep.erros).toEqual([])
    const fonteLivro = FONTES_1845[NO.livro]
    expect(fonteLivro).toBeDefined()
    expect(fonteLivro.falas.A0.de.length).toBeLessThan(fonteLivro.falas.B1.de.length)
    expect(fonteLivro.falas.A0.pt).not.toBe(fonteLivro.falas.A0.de)

    const s = storyOf(QUEST_1845, 'A0')!
    expect(s.lineFor(AO.encaminhar)).toBe(TAREFA_1845_OFICIO)
    expect(s.lineFor(AO.encaminharAjuda)).toBe(TAREFA_1845_OFICIO)
    for (const [lvl, v] of Object.entries(TAREFA_1845_OFICIO.nivel)) {
      expect(v.opcoes.length).toBe(3)
      expect(new Set(v.opcoes).size).toBe(3)
      expect(v.opcoesGlosa?.length).toBe(3)
      expect(v.porque.length).toBe(3)
      for (const uid of v.ensina) {
        const u = unitById(uid)!
        expect(u).toBeDefined()
        expect(bandIx(u.faixa)).toBeLessThanOrEqual(lvl === 'A0' ? 1 : 3)
        expect(u.chunks.some(c => [v.fala, ...v.opcoes].some(t => hasChunk(t, c.t)))).toBe(true)
      }
    }
  })

  it.each([
    ['ações de Investigação', () => {
      let log: SkillLog = {}
      log = praticarChave(log, 'bancada:bierkrug:bild', ['investigacao'])
      log = praticarChave(log, 'bancada:bierkrug:boden', ['investigacao'])
      return efetivos(log)
    }],
    ['carteirinha do arquivo (EQUIP)', () => efetivos({}, { 'sk-leserausweis': 1 })],
    ['ofício de Investigador (classes.ts)', () => efetivos({}, {}, bonusClasse({ mestre: 'investigador' }))],
  ])('libera a rota do livro de carga com Investigação efetiva via %s', (_origem, montarSkills) => {
    const skills = montarSkills()
    expect(skills[SKILL_1845_OFICIO.id]).toBeGreaterThanOrEqual(SKILL_1845_OFICIO.nivel)
    const noPosto = entra('A0')
    const opLivro = opcoes1845(def, noPosto, { skills }).find(o => o.edge.id === AO.abrirLivro)
    expect(opLivro).toBeDefined()
    expect(opLivro!.bloqueio).toBeNull()
    const noLivro = acaoVisita1845(def, noPosto, AO.abrirLivro, { skills }, agora)
    expect(noLivro.run.no).toBe(NO.livro)
  })

  it.each(['A0', 'B1'] as const)('conclui a rota de ofício em %s com objeto, procedência, memória e linha no Diário distintos', level => {
    const skills = efetivos({}, { 'sk-leserausweis': 1 })
    const noPosto = entra(level)
    const noLivro = acaoVisita1845(def, noPosto, AO.abrirLivro, { skills }, agora)
    const naTarefa = acaoVisita1845(def, noLivro, AO.prepararGuia, { skills }, agora)
    expect(naTarefa.run.flags).toContain(PISTAS_1845_OFICIO.livro)
    expect(opcoes1845(def, naTarefa, { skills }).some(o => o.edge.id === AO.encaminharAjuda)).toBe(false)

    const confirmada = acaoVisita1845(def, naTarefa, AO.encaminhar, { skills }, agora)
    expect(confirmada.run.no).toBe(NO.baldeacao)
    expect(confirmada.run.evidencias).toMatchObject([{ edge: AO.encaminhar, tipo: 'independente' }])
    expect(evento1845(confirmada)).toBeNull()

    const fim = acaoVisita1845(def, confirmada, AO.retornarBaldeacao, { skills }, agora)
    expect(fim.run).toMatchObject({ no: NO.voltouBaldeacao, terminada: true })
    expect(count(fim.inv, REGISTRO_1845)).toBe(1)
    expect(count(fim.inv, EXTRATO_1845)).toBe(1)
    expect(fim.prov[EXTRATO_1845]).toMatchObject({ lugar: LUGAR_ARQUIVO_LENZ, quest: QUEST_1845 })

    const conseq = consequencia1845(fim.run.no, fim.prov)
    expect(conseq.rotaOficio).toBe(true)
    expect(conseq.documento.id).toBe(EXTRATO_1845)
    expect(conseq.memoria?.npc).toBe('dr-lenz')
    expect(conseq.memoria?.fato).toBe(MEMORIA_CHAVES_1845.baldeacao)
    expect(MEMORIA_MUNDO['dr-lenz'][MEMORIA_CHAVES_1845.baldeacao]).toEqual(conseq.memoria?.fala)

    const ev = evento1845(fim)!
    expect(ev).toMatchObject({
      id: `rpg-${QUEST_1845}-oficio-baldeacao`,
      item: `${QUEST_1845}/${AO.encaminhar}`,
      hints: 0,
      meta: { tipo: 'independente' },
    })
    expect(xpFor(makeEvent(ev, 'de', agora))).toBe(0)
  })

  it('marca como assistida a tarefa do ofício quando o jogador usa tradução ou ajuda, sem bloquear nem pagar XP', () => {
    const skills = efetivos({}, { 'sk-leserausweis': 1 })
    let v = acaoVisita1845(def, entra('A0'), AO.abrirLivro, { skills }, agora)
    v = { ...v, run: { ...v.run, ajuda: { ...v.run.ajuda, [NO.livro]: ASSISTED_FROM } } }
    v = acaoVisita1845(def, v, AO.prepararGuia, { skills }, agora)
    v = acaoVisita1845(def, v, AO.encaminhar, { skills }, agora)
    const fim = acaoVisita1845(def, v, AO.retornarBaldeacao, { skills }, agora)

    expect(fim.run.no).toBe(NO.voltouBaldeacao)
    expect(count(fim.inv, EXTRATO_1845)).toBe(1)
    const ev = evento1845(fim)!
    expect(ev).toMatchObject({ hints: 1, meta: { tipo: 'assistida' } })
    expect(xpFor(makeEvent(ev, 'de', agora))).toBe(0)
  })

  it('sem skill, bloqueia com motivo em português indicando onde e com quem treinar, e iniciante com saldo zero fecha pelo caminho gratuito', () => {
    const skills = efetivos({})
    const noPosto = entra('A0')
    expect(noPosto.inv).toEqual(emptyInventory())
    const opLivro = opcoes1845(def, noPosto, { skills }).find(o => o.edge.id === AO.abrirLivro)!
    expect(opLivro.bloqueio).toBe('precisa de investigacao 1')
    const motivo = motivoSkill1845(opLivro.edge, opLivro.bloqueio)!
    expect(motivo).toContain('Investigação 1')
    expect(motivo).toContain('Ofício')
    expect(motivo).toContain('Herr Brandt')
    expect(motivo).toContain('Frau Sommer')
    expect(motivo).toContain('Dr. Lenz')
    expect(DICA_TREINO_1845).toContain('Investigador')
    expect(() => acaoVisita1845(def, noPosto, AO.abrirLivro, { skills }, agora)).toThrow('precisa de investigacao 1')

    // Caminho gratuito: A0, € 0, sem skill, sem itens, sem NPCs disponíveis
    const obs = acaoVisita1845(def, noPosto, A.acompanhar, { skills, ausentes: ['historia-1845-selma-reinacher'] }, agora)
    const decisao = acaoVisita1845(def, obs, A.anotarObservacao, { skills }, agora)
    const enviar = opcoes1845(def, decisao, { skills }).find(o => o.edge.para === N.trem && !o.bloqueio)!
    const noTrem = acaoVisita1845(def, decisao, enviar.edge.id, { skills }, agora)
    const voltarOp = opcoes1845(def, noTrem, { skills })[0]!
    const fim = acaoVisita1845(def, noTrem, voltarOp.edge.id, { skills }, agora)

    expect(fim.run).toMatchObject({ no: N.voltouTrem, terminada: true })
    expect(count(fim.inv, 'euro')).toBe(0)
    expect(count(fim.inv, REGISTRO_1845)).toBe(1)
    expect(count(fim.inv, EXTRATO_1845)).toBe(0)
    expect(evento1845(fim)).toBeNull()

    const conseqGratuita = consequencia1845(fim.run.no, fim.prov)
    expect(conseqGratuita.rotaOficio).toBe(false)
    expect(conseqGratuita.documento.id).toBe(REGISTRO_1845)
    expect(conseqGratuita.documento.procedencia?.lugar).toBe('Arquivo de Freiburg')
    expect(conseqGratuita.memoria?.fato).toBe(MEMORIA_CHAVES_1845.despacho)
    expect(conseqGratuita.memoria?.fala.de).not.toBe(MEMORIA_MUNDO['dr-lenz'][MEMORIA_CHAVES_1845.baldeacao].de)
  })

  it('produz memórias distintas da Dr. Lenz no BondWorld conforme o caminho sem apagar outras memórias', () => {
    const base = lembrar(emptyWorld(), 'herr-brandt', 'vendeu-original')
    const wOficio = lembrar(base, 'dr-lenz', MEMORIA_CHAVES_1845.baldeacao)
    const wComum = lembrar(base, 'dr-lenz', MEMORIA_CHAVES_1845.despacho)
    const wDeposito = lembrar(base, 'dr-lenz', MEMORIA_CHAVES_1845.deposito)

    const mOficio = lembranca(wOficio, 'dr-lenz', MEMORIA_MUNDO['dr-lenz'])!
    const mComum = lembranca(wComum, 'dr-lenz', MEMORIA_MUNDO['dr-lenz'])!
    const mDeposito = lembranca(wDeposito, 'dr-lenz', MEMORIA_MUNDO['dr-lenz'])!

    expect(new Set([mOficio.fala.de, mComum.fala.de, mDeposito.fala.de]).size).toBe(3)
    expect(wOficio.bonds['herr-brandt']?.memoria).toEqual(base.bonds['herr-brandt']?.memoria)
  })

  it('não paga recompensa duas vezes e mantém ajuda de 5 níveis nos nós novos', async () => {
    const skills = efetivos({}, { 'sk-leserausweis': 1 })
    const noLivro = acaoVisita1845(def, entra('A0'), AO.abrirLivro, { skills }, agora)
    let vAjuda = noLivro
    for (let i = 1; i <= 5; i++) {
      const h = ajuda(def, vAjuda.run)
      expect(h.nivel).toBe(i)
      expect(h.texto.trim().length).toBeGreaterThan(10)
      vAjuda = { ...vAjuda, run: h.run }
    }

    // Voltar do livro ao posto e terminar pela rota comum entrega apenas REGISTRO_1845 (1)
    const deVolta = acaoVisita1845(def, noLivro, AO.anotarLivro, { skills }, agora)
    expect(deVolta.run.no).toBe(N.despacho)
    expect(deVolta.run.flags).toContain(PISTAS_1845_OFICIO.livro)

    // Concluir pela rota de ofício e tentar repetir gravação/passo não duplica item
    const naTarefa = acaoVisita1845(def, noLivro, AO.prepararGuia, { skills }, agora)
    const baldeacao = acaoVisita1845(def, naTarefa, AO.encaminhar, { skills }, agora)
    const fim = acaoVisita1845(def, baldeacao, AO.retornarBaldeacao, { skills }, agora)
    expect(() => acaoVisita1845(def, fim, AO.retornarBaldeacao, { skills }, agora)).toThrow('quest já terminada')

    const { visita: salva, atualizada } = await saveVisita1845(def, fim)
    expect(atualizada).toBe(true)
    const repetida = await saveVisita1845(def, fim)
    expect(repetida).toEqual({ visita: salva, atualizada: false })
    expect(count(salva.inv, REGISTRO_1845)).toBe(1)
    expect(count(salva.inv, EXTRATO_1845)).toBe(1)
  })

  it('abre saves do capítulo de 1845 criados antes desta peça (em andamento e concluídos)', async () => {
    // 1. Save antigo no meio da visita (na carta de porte)
    const saveAntigoMeio: Visita1845 = {
      run: {
        quest: QUEST_1845, version: 1, no: N.porte,
        flags: [PISTAS_1845.aviso], checkpoint: N.despacho, ajuda: {}, evidencias: [], terminada: false,
      },
      level: 'B1',
      inv: { items: { [CANHOTO_1845]: 1 }, ops: [`quest:${QUEST_1845}@1:${N.porte}-anotar`] },
      prov: { [CANHOTO_1845]: { quando: '2026-12-04', lugar: 'Posto de despacho da praça', regiao: 'de-freiburg-1845', quest: QUEST_1845, titulo: 'A encomenda de 1845' } },
      revisao: 3,
    }
    docs.set(VISITA_1845_PATH, saveAntigoMeio)
    const carregadoMeio = (await loadVisita1845(def))!
    expect(carregadoMeio).toEqual(saveAntigoMeio)
    const deVoltaPosto = acaoVisita1845(def, carregadoMeio, `${N.porte}-anotar`, {}, agora)
    expect(opcoes1845(def, deVoltaPosto, { skills: { investigacao: 1 } }).find(o => o.edge.id === AO.abrirLivro)?.bloqueio).toBeNull()

    // 2. Save antigo já concluído em voltou-trem
    const saveAntigoTrem: Visita1845 = {
      run: {
        quest: QUEST_1845, version: 1, no: N.voltouTrem,
        flags: [PISTAS_1845.aviso, PISTAS_1845.porte, PISTAS_1845.testemunho], checkpoint: N.despacho, ajuda: {},
        evidencias: [{ edge: A.despachar, lingua: 'de', modalidade: 'ler', alvo: 'identificar a remessa e seu destino cruzando as fontes', tipo: 'independente' }],
        terminada: true,
      },
      level: 'B1',
      inv: { items: { [CANHOTO_1845]: 1, [REGISTRO_1845]: 1 }, ops: [`quest:${QUEST_1845}@1:${REGISTRO_1845}`] },
      prov: { [REGISTRO_1845]: { quando: '2026-12-04', lugar: 'Arquivo de Freiburg', regiao: 'de-altstadt', quest: QUEST_1845, titulo: 'A encomenda de 1845' } },
      revisao: 9,
      retornoEm: Date.parse('2026-12-04T22:00:00Z'),
    }
    docs.set(VISITA_1845_PATH, saveAntigoTrem)
    const carregadoTrem = (await loadVisita1845(def))!
    expect(carregadoTrem).toEqual(saveAntigoTrem)
    expect(consequencia1845(carregadoTrem.run.no, carregadoTrem.prov).rotaOficio).toBe(false)
    expect(evento1845(carregadoTrem)).toMatchObject({ id: `rpg-${QUEST_1845}-despacho`, hints: 0 })

    // 3. Save antigo já concluído em voltou-deposito
    const saveAntigoDeposito: Visita1845 = {
      ...saveAntigoTrem,
      run: { ...saveAntigoTrem.run, no: N.voltouDeposito, evidencias: [] },
    }
    docs.set(VISITA_1845_PATH, saveAntigoDeposito)
    const carregadoDep = (await loadVisita1845(def))!
    expect(carregadoDep.run).toMatchObject({ no: N.voltouDeposito, terminada: true })
    expect(consequencia1845(carregadoDep.run.no, carregadoDep.prov).memoria?.fato).toBe(MEMORIA_CHAVES_1845.deposito)
    expect(evento1845(carregadoDep)).toBeNull()
  })

  it('treina e persiste Investigação nas ações da rota de ofício com chaves idempotentes (independente e assistida)', async () => {
    let log: SkillLog = {}
    const skills = efetivos(log, { 'sk-leserausweis': 1 })
    expect(nivel(log, 'investigacao')).toBe(0)
    expect(skills.investigacao).toBe(1)

    const noPosto = entra('A0')
    // 1ª ação treinável: abrir o livro de carga
    const edgeLivro = passagemTreino1845(def, noPosto.run, AO.abrirLivro)
    expect(edgeLivro?.id).toBe(AO.abrirLivro)
    const noLivro = acaoVisita1845(def, noPosto, AO.abrirLivro, { skills }, agora)
    log = praticarVisita1845(def, noPosto.run, AO.abrirLivro, log)
    expect(log.investigacao).toEqual([`${QUEST_1845}:${AO.abrirLivro}`])
    expect(nivel(log, 'investigacao')).toBe(0)

    // Voltar e reabrir o livro não duplica o treino (idempotente)
    const voltouPosto = acaoVisita1845(def, noLivro, AO.anotarLivro, { skills }, agora)
    expect(passagemTreino1845(def, noLivro.run, AO.anotarLivro)).toBeNull()
    const logReaberto = praticarVisita1845(def, voltouPosto.run, AO.abrirLivro, log)
    expect(logReaberto).toBe(log)

    // Preparar guia não treina fabricação por fallback de `acao: 'combinar'`
    const edgePreparar = nodeOf(def, NO.livro).saidas.find(e => e.id === AO.prepararGuia)!
    expect(passagemTreino1845(def, noLivro.run, AO.prepararGuia)).toBeNull()
    expect(praticar(log, QUEST_1845, edgePreparar)).toBe(log)
    const naTarefa = acaoVisita1845(def, noLivro, AO.prepararGuia, { skills }, agora)

    // 2ª ação treinável: confirmar a guia leva Investigação permanente ao nível 1 (mesmo sem a carteirinha)
    const logIndependente = praticarVisita1845(def, naTarefa.run, AO.encaminhar, log)
    expect(logIndependente.investigacao).toEqual([`${QUEST_1845}:${AO.abrirLivro}`, `${QUEST_1845}:${AO.encaminhar}`])
    expect(nivel(logIndependente, 'investigacao')).toBe(1)
    expect(efetivos(logIndependente).investigacao).toBe(1)

    // Versão assistida (direta ou via ajuda >= ASSISTED_FROM) usa a mesma chave idempotente
    const logAssistida = praticarVisita1845(def, naTarefa.run, AO.encaminharAjuda, log)
    expect(logAssistida).toEqual(logIndependente)
    expect(praticarVisita1845(def, naTarefa.run, AO.encaminharAjuda, logIndependente)).toBe(logIndependente)
    const naTarefaComAjuda = { ...naTarefa.run, ajuda: { [NO.livro]: ASSISTED_FROM } }
    expect(passagemTreino1845(def, naTarefaComAjuda, AO.encaminhar)?.id).toBe(AO.encaminharAjuda)
    expect(praticarVisita1845(def, naTarefaComAjuda, AO.encaminhar, log)).toEqual(logIndependente)

    // Persistência em rpg/skills
    await saveSkills(logIndependente)
    expect(docs.get(SKILLS_PATH)).toEqual(logIndependente)
    expect(await loadSkills()).toEqual(logIndependente)

    // Ações da rota base (incluindo cruzar pistas) não alteram skills existentes
    let base = entra('A0')
    for (const fonte of [N.aviso, N.porte, N.testemunho]) {
      base = acaoVisita1845(def, acaoVisita1845(def, base, `${fonte}-abrir`, {}, agora), `${fonte}-anotar`, {}, agora)
    }
    expect(passagemTreino1845(def, base.run, A.cruzar)).toBeNull()
    expect(praticarVisita1845(def, base.run, A.cruzar, log)).toBe(log)
  })

  it('revisão #311: quem viu a triagem ou a recusa em português chega à guia como assistido; a ajuda só entrega a resposta do nível 4 em diante', () => {
    const skills = efetivos({}, { 'sk-leserausweis': 1 })
    const guia = (v: ReturnType<typeof entra>) => acaoVisita1845(def, acaoVisita1845(def, v, AO.abrirLivro, { skills }, agora), AO.prepararGuia, { skills }, agora)
    // observou a triagem (explicada em português) e voltou ao posto
    let v = acaoVisita1845(def, entra('B1'), A.acompanhar, { skills }, agora)
    v = acaoVisita1845(def, v, A.anotarObservacao, { skills }, agora)
    v = acaoVisita1845(def, v, 'historia-1845-rever', { skills }, agora)
    expect(tarefa1845Assistida(guia(v).run)).toBe(true)
    const fim = acaoVisita1845(def, guia(v), AO.encaminhar, { skills }, agora)
    expect(fim.run.evidencias.at(-1)).toMatchObject({ edge: AO.encaminharAjuda, tipo: 'assistida' })
    // recusa: o carregador explica em português qual caixa é a 72
    let r = acaoVisita1845(def, entra('B1'), A.acompanhar, { skills }, agora)
    r = acaoVisita1845(def, r, A.anotarObservacao, { skills }, agora)
    r = acaoVisita1845(def, r, A.errar, { skills }, agora)
    r = acaoVisita1845(def, r, 'historia-1845-recuperar', { skills }, agora)
    expect(tarefa1845Assistida(guia(r).run)).toBe(true)
    // sem nada disso, continua independente
    expect(tarefa1845Assistida(guia(entra('B1')).run)).toBe(false)

    // os níveis 1–3 (ainda independentes) não trazem destino nem glosa; a resposta fica do nível ASSISTED_FROM em diante
    for (const no of [NO.livro, NO.tarefa]) {
      const textos = nodeOf(def, no).ajuda!
      expect(ASSISTED_FROM).toBe(4)
      for (const t of textos.slice(0, ASSISTED_FROM - 1)) expect(t).not.toMatch(/=|Basel|quatro horas/)
    }
    expect(FATO_1845_OFICIO.url).toContain('wikipedia.org/wiki/Freiburg_(Breisgau)_Hauptbahnhof')
    expect(FATO_1845_OFICIO.fonte).toMatch(/secundária/)
  })

  it('revisão #311: quem fechou pela rota gratuita visita de novo depois de treinar e chega ao livro de carga, sem documento nem evento em dobro', async () => {
    let v = acaoVisita1845(def, entra('A0'), A.acompanhar, {}, agora)
    v = acaoVisita1845(def, v, A.anotarObservacao, {}, agora)
    v = acaoVisita1845(def, v, A.guardar, {}, agora)
    v = acaoVisita1845(def, v, 'historia-1845-retornar-deposito', {}, agora)
    expect(v.run.terminada).toBe(true)
    expect(evento1845(v)).toBeNull()
    const salva = (await saveVisita1845(def, v)).visita

    const emAndamento = entra('A0')
    expect(revisitar1845(def, emAndamento, 'A0')).toBe(emAndamento) // só depois de um desfecho
    const nova = revisitar1845(def, salva, 'A0')
    expect(nova).toMatchObject({ run: { no: def.inicio, terminada: false, flags: [], evidencias: [] }, revisao: salva.revisao })
    expect((await saveVisita1845(def, nova)).atualizada).toBe(true)

    const skills = efetivos({}, { 'sk-leserausweis': 1 })
    let r = acaoVisita1845(def, (await loadVisita1845(def))!, A.entrar, { skills }, agora)
    r = acaoVisita1845(def, r, AO.abrirLivro, { skills }, agora)
    r = acaoVisita1845(def, r, AO.prepararGuia, { skills }, agora)
    r = acaoVisita1845(def, r, AO.encaminhar, { skills }, agora)
    const fim = acaoVisita1845(def, r, opcoes1845(def, r, { skills })[0].edge.id, { skills }, agora)
    expect(fim.run.terminada).toBe(true)
    expect(count(fim.inv, REGISTRO_1845)).toBe(1)
    expect(count(fim.inv, EXTRATO_1845)).toBe(1)
    expect(evento1845(fim)).toMatchObject({ id: 'rpg-historia-1845-encomenda-oficio-baldeacao', hints: 0 })
  })

  it('persiste tentativa errada na tarefa de ofício entre pausa, reload e retorno ao posto, mantendo a conclusão como assistida', async () => {
    const skills = efetivos({}, { 'sk-leserausweis': 1 })
    const noLivro = acaoVisita1845(def, entra('B1'), AO.abrirLivro, { skills }, agora)
    const naTarefa = acaoVisita1845(def, noLivro, AO.prepararGuia, { skills }, agora)
    expect(tarefa1845Assistida(naTarefa.run)).toBe(false)
    expect(resolverAcao1845Oficio(naTarefa.run, AO.encaminhar)).toBe(AO.encaminhar)

    // Ao errar uma opção, o marcador é gravado de forma idempotente em run.flags
    const runComErro = marcarErroTarefa1845(naTarefa.run)
    expect(runComErro.flags).toContain(ERRO_1845_OFICIO)
    expect(marcarErroTarefa1845(runComErro)).toBe(runComErro)
    expect(tarefa1845Assistida(runComErro)).toBe(true)
    expect(resolverAcao1845Oficio(runComErro, AO.encaminhar)).toBe(AO.encaminharAjuda)

    const { visita: salvaComErro, atualizada } = await saveVisita1845(def, { ...naTarefa, run: runComErro })
    expect(atualizada).toBe(true)

    // 1. Pausa e recarrega a visita: mesmo tentando a passagem independente, conclui como assistida e mantém o treino
    const retomada = (await loadVisita1845(def))!
    expect(retomada).toEqual(salvaComErro)
    expect(retomada.run.flags).toContain(ERRO_1845_OFICIO)
    expect(passagemTreino1845(def, retomada.run, AO.encaminhar)?.id).toBe(AO.encaminharAjuda)
    const logPosErro = praticarVisita1845(def, retomada.run, AO.encaminhar, praticarVisita1845(def, entra('B1').run, AO.abrirLivro, {}))
    expect(nivel(logPosErro, 'investigacao')).toBe(1)

    const fimRetomada = acaoVisita1845(def, acaoVisita1845(def, retomada, AO.encaminhar, { skills }, agora), AO.retornarBaldeacao, { skills }, agora)
    expect(fimRetomada.run.evidencias).toMatchObject([{ edge: AO.encaminharAjuda, tipo: 'assistida' }])
    const evRetomada = evento1845(fimRetomada)!
    expect(evRetomada).toMatchObject({ hints: 1, meta: { tipo: 'assistida' } })
    expect(xpFor(makeEvent(evRetomada, 'de', agora))).toBe(0)

    // 2. Voltar ao posto de despacho e reabrir o livro e a tarefa mantém o marcador de tentativa errada
    const voltouPosto = acaoVisita1845(def, retomada, AO.voltarPosto, { skills }, agora)
    const reabriuLivro = acaoVisita1845(def, voltouPosto, AO.abrirLivro, { skills }, agora)
    const reabriuTarefa = acaoVisita1845(def, reabriuLivro, AO.prepararGuia, { skills }, agora)
    expect(reabriuTarefa.run.flags).toContain(ERRO_1845_OFICIO)
    const fimReaberta = acaoVisita1845(def, acaoVisita1845(def, reabriuTarefa, AO.encaminhar, { skills }, agora), AO.retornarBaldeacao, { skills }, agora)
    expect(evento1845(fimReaberta)).toMatchObject({ hints: 1, meta: { tipo: 'assistida' } })

    // 3. Desistir da guia após errar e concluir pela leitura base também conta como assistida
    let base = voltouPosto
    for (const fonte of [N.aviso, N.porte, N.testemunho]) {
      base = acaoVisita1845(def, acaoVisita1845(def, base, `${fonte}-abrir`, { skills }, agora), `${fonte}-anotar`, { skills }, agora)
    }
    const decisaoBase = acaoVisita1845(def, base, A.cruzar, { skills }, agora)
    const tremBase = acaoVisita1845(def, decisaoBase, A.despachar, { skills }, agora)
    const voltarOp = opcoes1845(def, tremBase, { skills })[0]!
    const fimBase = acaoVisita1845(def, tremBase, voltarOp.edge.id, { skills }, agora)
    expect(evento1845(fimBase)).toMatchObject({ hints: 1, meta: { tipo: 'assistida' } })
  })
})
