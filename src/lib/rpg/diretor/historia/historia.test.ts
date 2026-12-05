import { describe, it, expect } from 'vitest'
import { buscarFatos, fatoPorId, rotulo } from '../../cultura'
import { anoDe } from '../../cultura/schema'
import { padraoPorId } from '../../biblioteca'
import { WORLD_CATALOG } from '../../stories'
import { emptyInventory } from '../../items'
import { emptyWorld } from '../../bonds'
import { hasChunk, unitById } from '../../curriculum'
import { validate } from '../../validate'
import { start, step, type Ctx } from '../../quest'
import {
  FAMILIAS, combinacoes, compilar, contextoEm, contextoComEstado, vazio, sessao, transicao,
  jogar, reconciliar, ganchosPendentes, fatosDe, cleanInstancia, validarSnapshot, opDiretor, elegivel, somarDias,
  type Familia, type Instancia, type Contexto, type EstadoDiretor, type Recursos, type Slots,
} from '..'
import { descobertasDe } from './descobertas'

const HISTORIAS = FAMILIAS.filter(f => f.id.startsWith('dir-historia-'))
const dia0 = '2026-12-05'
const recursos = (dia = 1): Recursos => ({ inv: emptyInventory(), skills: {}, bonds: { ...emptyWorld(), dia }, prov: {} })
const em = (dia = dia0, nivel: Contexto['nivel'] = 'A0', r = recursos()) => contextoEm(new Date(dia + 'T10:00:00'), r, 'de', nivel)
const mundo = (i: Instancia): EstadoDiretor => ({ ...vazio('historia-teste'), instancias: [i] })
const fPor = (i: Instancia) => HISTORIAS.find(f => f.id === i.familia)!
const iPor = (w: EstadoDiretor, i: Instancia) => w.instancias.find(x => x.id === i.id)!
const nascido = (f: Familia, seed: string, c = em()) => sessao(vazio(seed), c, 1, [f]).instancias[0]
const finaisDe = (i: Instancia, ctx: Ctx = {}) => {
  const fila = [{ run: start(i.def), path: [] as string[] }], vistos = new Set<string>(), finais = new Map<string, string[]>()
  for (let p = 0; p < fila.length; p++) {
    const { run, path } = fila[p], k = run.no + ':' + [...run.flags].sort().join(':')
    if (vistos.has(k)) continue
    vistos.add(k)
    if (run.terminada) { finais.set(run.no, path); continue }
    for (const e of i.def.nos.find(n => n.id === run.no)!.saidas.filter(e => !e.assistida)) {
      const r = step(i.def, WORLD_CATALOG, run, emptyInventory(), e.id, ctx)
      if (r.ok) fila.push({ run: r.run, path: [...path, e.id] })
    }
  }
  return finais
}

const caminhos: Record<string, { a: string[]; b: string[]; erro: string[] }> = {
  'dir-historia-achado': { a: ['vista-fonte','vista-verso','vista-etiquetar'], b: ['vista-rosa','vista-observar','vista-album'], erro: ['vista-fonte','vista-verso','vista-erro'] },
  'dir-historia-exposicao': { a: ['expo-referencia','expo-ficha','expo-legenda'], b: ['expo-curadora','expo-cronologia','expo-dossie'], erro: ['expo-referencia','expo-ficha','expo-autentico'] },
  'dir-historia-lenda': { a: ['lenda-documento','lenda-texto','lenda-rascunho','lenda-duas-legendas'], b: ['lenda-voz','lenda-lenz','lenda-rascunho','lenda-contar'], erro: ['lenda-documento','lenda-texto','lenda-rascunho','lenda-confundir'] },
  'dir-historia-entrelinhas': { a: ['vida-contexto','vida-folha','vida-mesa'], b: ['vida-depoimento','vida-local','vida-voz'], erro: ['vida-contexto','vida-folha','vida-engano'] },
}
const retificacoes: Record<string, string[]> = {
  'dir-historia-achado': ['vista-retificacao','vista-observar','vista-album'],
  'dir-historia-exposicao': ['expo-pergunta','expo-cronologia','expo-dossie'],
  'dir-historia-lenda': ['lenda-voz','lenda-lenz','lenda-emenda','lenda-contar'],
  'dir-historia-entrelinhas': ['vida-emenda','vida-local','vida-voz'],
}
function play(w: EstadoDiretor, i: Instancia, path: string[], dia = i.momento.dia, r = recursos(), ctx: Ctx = {}, ajuda = false) {
  const a = transicao(w, i.id, 'aceitar', dia, r.bonds.dia)
  expect(a.ok).toBe(true)
  let next = a.estado
  for (const id of path) {
    const run = iPor(next,i).run
    const e = i.def.nos.find(n => n.id === run.no)?.saidas.find(e => e.id === id)
    expect(e, i.def.titulo + ': ' + id).toBeDefined()
    const p = jogar(next, i.id, run.no, ajuda && e?.desafio ? id + '-ajuda' : id, dia, Date.parse(dia + 'T10:00:00Z'), r, ctx)
    if (p.ok === false) throw new Error(id + ': ' + p.motivo)
    next = p.estado
  }
  return next
}
function amostras(f: Familia) {
  const distintos = new Map<string, Instancia>()
  for (let s = 0; s < 160 && distintos.size < 3; s++) {
    const i = nascido(f, 'historia-' + s)
    if (i && !distintos.has(i.origem.fatos[0])) distintos.set(i.origem.fatos[0], i)
  }
  expect(distintos.size, f.id).toBe(3)
  return [...distintos.values()]
}
function verificarFatos(i: Instancia, dia = i.momento.dia) {
  expect(i.origem.fatos.length).toBeGreaterThan(0)
  expect(i.origem.padroes.length).toBeGreaterThan(0)
  expect(i.origem.padroes.every(id => !!padraoPorId(id))).toBe(true)
  const recuperaveis = buscarFatos({ lingua: i.lingua, cidade: i.def.casa, data: dia,
    anoDaCena: Number(dia.slice(0,4)), n: 100, seed: i.semente })
  for (const id of i.origem.fatos) {
    const f = fatoPorId(id, i.lingua, i.def.casa)!
    expect(f, id).toBeDefined()
    expect(f.sensivel).not.toBe(true)
    expect(anoDe(f.periodo.ate)).toBeLessThanOrEqual(Number(dia.slice(0,4)))
    expect(f.conhecidoDesde ?? 0).toBeLessThanOrEqual(Number(dia.slice(0,4)))
    expect(recuperaveis.map(x => x.id)).toContain(id)
    const etiqueta = { documentado: 'Belegt:', tradicao: 'Brauch:', lenda: 'Sage:', hipotese: 'Vermutung:' }[f.classe]
    const falas = i.falas.filter(l => l.nivel.B1.fala.includes(f.de))
    expect(falas.length, id).toBeGreaterThan(0)
    for (const l of falas) for (const v of [l.nivel.A0,l.nivel.B1]) {
      expect(v.fala.startsWith(etiqueta)).toBe(true)
      expect(v.glosa.startsWith(rotulo(f.classe) + ':')).toBe(true)
    }
  }
  for (const l of i.falas) for (const v of [l.nivel.A0,l.nivel.B1]) {
    expect(v.glosa).toBeTruthy()
    const texto = [v.fala, ...(l.modalidade === 'falar' || l.modalidade === 'escrever' ? v.opcoes : [])].join(' ')
    expect(v.ensina.some(u => unitById(u)?.chunks.some(ch => hasChunk(texto, ch.t))), l.id + ': ' + v.fala).toBe(true)
  }
  // Qualquer linha que usa uma referência oral não documentada mantém sua classe,
  // inclusive a versão curta; nenhum depoimento inventado tem prefixo de documento.
  for (const l of i.falas) {
    if (l.cena === 'Lenda' || l.cena === 'Tradição') expect(l.nivel.A0.fala).not.toMatch(/^Belegt:/)
    if (l.cena?.startsWith('Ficção do jogo')) expect(l.nivel.B1.fala).toMatch(/^Erfunden/)
  }
}

describe('Mistérios históricos: slots recuperados e caminhos jogáveis', () => {
  it('valida toda combinação proposta em datas, níveis e sementes, inclusive atalhos de conhecimento', () => {
    expect(HISTORIAS.map(f => f.id)).toEqual(expect.arrayContaining(Object.keys(caminhos)))
    let total = 0
    const descobertos = Object.fromEntries(buscarFatos({ lingua: 'de', cidade: 'freiburg', n: 100, seed: 0 })
      .map(f => ['conhecimento:' + f.id, { chave: 'conhecimento:' + f.id, valor: true, dia: dia0, instancia: 'teste' }]))
    // Inclui o dia anterior ao documento da universidade, um ano antigo antes da torre,
    // data anterior à festa de Natal e data dentro dela. Cada slot válido tem 2 rotas base.
    for (const f of HISTORIAS) for (const dia of ['1321-06-10','1457-09-20','1457-09-21','1845-06-15','1906-06-15','2026-06-15',dia0]) {
      for (const s of combinacoes(f)) for (const nivel of ['A0','B1'] as const) for (const seed of [0, 61]) {
        const c = { ...em(dia,nivel), fatos: seed === 61 && dia === dia0 ? descobertos : {} }
        const id = `dir-teste-${dia}-0`
        const r = f.compor(s, { ...c, geracao: { instancia: id, semente: seed } })
        const i = compilar(f, s, c, id, seed)
        if (!r) { expect(i).toBeNull(); continue }
        expect(i, f.id + ':' + dia + ':' + s.objeto.id).not.toBeNull()
        expect(validarSnapshot(i!)).toBe(true)
        expect(cleanInstancia(JSON.parse(JSON.stringify(i)))).not.toBeNull()
        verificarFatos(i!)
        const fs = finaisDe(i!)
        expect(i!.alternativas.every(a => fs.has(a))).toBe(true)
        expect(fs.has('engano')).toBe(true)
        expect(i!.falas.some(l => l.modalidade === 'ouvir')).toBe(true)
        expect(i!.falas.some(l => l.modalidade === 'ler')).toBe(true)
        total++
      }
    }
    expect(total).toBeGreaterThan(250)
    console.log('Combinações data/slots/faixa/semente/conhecimento validadas:', total)
  }, 120_000)

  it.each(Object.keys(caminhos))('%s: 3 sementes, fatos diferentes, duas soluções e recompensa única', id => {
    const f = HISTORIAS.find(f => f.id === id)!
    const is = amostras(f)
    for (const i of is) {
      verificarFatos(i)
      // Mesmo snapshot de oferta em saves separados: duas rotas completas, sem skill.
      const a = play(mundo(i), i, caminhos[id].a)
      const b = play(mundo(i), i, caminhos[id].b, dia0, recursos(), {}, true)
      expect(iPor(a,i).estado).toBe('concluida')
      expect(iPor(b,i).estado).toBe('concluida')
      expect(iPor(a,i).run.no).not.toBe(iPor(b,i).run.no)
      for (const w of [a,b]) {
        const r = reconciliar(w, recursos())
        expect(reconciliar(w,r)).toEqual(r)
        const salvo = cleanInstancia(JSON.parse(JSON.stringify(iPor(w,i))))!
        expect(salvo.estado).toBe('concluida')
        expect(reconciliar(mundo(salvo),r)).toEqual(r)
        expect(r.inv.ops.filter(x => x === opDiretor(i, 'recompensa')).length).toBeLessThanOrEqual(1)
        expect(new Set(descobertasDe(w, 'de').map(d => d.fato.id))).toEqual(new Set(i.origem.fatos))
        expect(descobertasDe(w, 'fr')).toEqual([])
        for (const f of i.origem.fatos) expect(fatosDe(w)['conhecimento:' + f]?.valor).toBe(true)
        expect(new Set(iPor(w,i).evidencias.map(e => e.id)).size).toEqual(iPor(w,i).evidencias.length)
        expect(jogar(w,i.id,iPor(w,i).run.no,'engano',dia0,Date.parse(dia0),r,{}).ok).toBe(false)
      }
      expect(reconciliar(a,recursos())).not.toEqual(reconciliar(b,recursos()))
      console.log(id, i.semente, i.origem.fatos.join(', '), '→', iPor(a,i).run.no, '/', iPor(b,i).run.no)
    }
  })

  it('a recuperação é sensível à semente mesmo com pessoa, lugar, objeto e instante fixados', () => {
    const f = HISTORIAS.find(f => f.id === 'dir-historia-achado')!, c = em()
    const s = combinacoes(f).find(s => s.incidente.id === 'atribuir' && s.pessoa.id === 'dr-lenz' && s.lugar.id === 'archiv')!
    const instancias = Array.from({ length: 30 }, (_, seed) => compilar(f,s,c,'dir-fixa-2026-12-05-0',seed)!)
    expect(new Set(instancias.map(i => i.origem.fatos[0])).size).toBeGreaterThanOrEqual(3)
    expect(compilar(f,s,c,'dir-fixa-2026-12-05-0',7)).toEqual(instancias[7])
    // Fora de Freiburg/idioma sem camada factual, não há promessa de história inventada.
    expect(compilar(f,s,{ ...c, lingua: 'fr' },'dir-fixa-2026-12-05-0',7)).toBeNull()
  })

  it('o dia exato da fundação e o ano da torre cortam as pistas que ainda não existem', () => {
    const expo = HISTORIAS.find(f => f.id === 'dir-historia-exposicao')!
    const s = combinacoes(expo).find(s => s.incidente.id === 'vitrine' && s.pessoa.id === 'dr-lenz' && s.lugar.id === 'archiv')!
    expect(compilar(expo,s,em('1457-09-20'),'dir-teste-1457-09-20-0',0)).toBeNull()
    expect(compilar(expo,s,em('1457-09-21'),'dir-teste-1457-09-21-0',0)?.origem.fatos).toEqual(['fato-fr-universidade-1457'])
    const vista = HISTORIAS.find(f => f.id === 'dir-historia-achado')!
    const slot = combinacoes(vista).find(s => s.incidente.id === 'atribuir' && s.pessoa.id === 'dr-lenz' && s.lugar.id === 'archiv' && s.objeto.id === 'foto')!
    for (let seed = 0; seed < 30; seed++) {
      expect(compilar(vista,slot,em('1905-01-01'),'dir-teste-1905-01-01-0',seed)?.origem.fatos).toEqual(['fato-fr-baechle-beira-rua'])
    }
  })

  it('a bancada é um caminho extra que funciona de verdade com Avaliação 1, sem substituir a fonte histórica', () => {
    const rotas: Record<string, string[]> = {
      'dir-historia-achado': ['bancada','vista-lupa-fonte','vista-etiquetar'],
      'dir-historia-exposicao': ['bancada','expo-bancada-fonte','expo-legenda'],
      'dir-historia-lenda': ['lenda-voz','lenda-lenz','lenda-bancada','lenda-rasura-lida','lenda-duas-legendas'],
      'dir-historia-entrelinhas': ['bancada','vida-bancada-fonte','vida-mesa'],
    }
    for (const f of HISTORIAS) {
      const i = nascido(f,'bancada-historia'), path = rotas[f.id]
      const w = mundo(i)
      const fim = play(w,i,path,dia0,recursos(),{ skills: { avaliacao: 1 } })
      expect(iPor(fim,i).estado).toBe('concluida')
      expect(iPor(fim,i).evidencias.some(e => e.evidencia.edge.includes('fonte') || e.evidencia.edge === 'lenda-lenz')).toBe(true)
      let run = start(i.def)
      for (const edge of path) {
        const r = step(i.def,WORLD_CATALOG,run,emptyInventory(),edge,{})
        if (edge === 'bancada' || edge === 'lenda-bancada') {
          expect(r.ok).toBe(false)
          break
        }
        expect(r.ok).toBe(true)
        if (r.ok) run = r.run
      }
      expect(i.alternativas.every(a => finaisDe(i).has(a))).toBe(true)
    }
  })

  it.each(Object.keys(caminhos))('%s: erro narrativo, volta ao mesmo caso e recusa sem pena', id => {
    const f = HISTORIAS.find(f => f.id === id)!, i = amostras(f)[0]
    let w = play(mundo(i),i,caminhos[id].erro)
    expect(iPor(w,i).estado).toBe('falhou')
    expect(descobertasDe(w,'de')).toEqual([])
    expect(reconciliar(w,recursos()).inv).toEqual(emptyInventory())
    const g = ganchosPendentes(w)[0]
    expect(g.prontoNoDiaJogado).toBe(2)
    const dia = somarDias(dia0,1), c = contextoComEstado({ ...em(dia), diaJogado: 1 },w)
    const slot: Slots = { ...i.slots, incidente: f.slots.incidentes.find(x => x.id === g.incidente)! }
    expect(elegivel(w,f,slot,c,g)).toBe(false)
    w = sessao(w,em(dia),2,[f])
    const j = w.instancias.find(x => x.ganchoDe === g.id)!
    expect(j).toBeDefined()
    expect(j.origem.fatos).toEqual(i.origem.fatos)
    expect(j.slots.objeto).toEqual(i.slots.objeto)
    expect(j.slots.pessoa).toEqual(i.slots.pessoa)
    expect(validate(j.def,WORLD_CATALOG).ok).toBe(true)
    const novaPista = retificacoes[id].find(e => !i.falas.some(l => l.id === e))!
    expect(j.falas.some(l => l.id === novaPista)).toBe(true)
    w = play(w,j,retificacoes[id],dia,recursos(2))
    expect(iPor(w,j).estado).toBe('concluida')
    expect(descobertasDe(w,'de')).toHaveLength(i.origem.fatos.length)
    expect(fatosDe(w)['historia:' + i.id + ':status']?.valor).not.toMatch(/contestad/)
    // A recusa não avança fatos culturais nem altera o dinheiro/itens.
    const recusa = transicao(mundo(i),i.id,'recusar',dia0,1)
    expect(recusa.ok).toBe(true)
    expect(descobertasDe(recusa.estado,'de')).toEqual([])
    expect(reconciliar(recusa.estado,recursos()).inv).toEqual(emptyInventory())
  })

  it('revalida os ganchos dos slots compatíveis, até quando o calendário original já passou', () => {
    let total = 0
    for (const f of HISTORIAS) for (const s of combinacoes(f)) for (const seed of [0,31,97]) {
      const i = compilar(f,s,em(),'dir-gancho-2026-12-05-0',seed)
      if (!i) continue
      const w = play(mundo(i),i,caminhos[f.id].erro)
      // Inclusive Advento: revisar uma lembrança de uma época passada não afirma
      // que a festa está acontecendo agora nem troca o objeto pelo de outra festa.
      const dia = '2027-06-20', c = contextoComEstado({ ...em(dia,'B1'), diaJogado: 2 }, w)
      const g = ganchosPendentes(w)[0]
      const slot: Slots = { ...i.slots, incidente: f.slots.incidentes.find(x => x.id === g.incidente)! }
      expect(elegivel(w,f,slot,c,g)).toBe(true)
      const j = compilar(f,slot,c,'dir-gancho-2027-06-20-0',seed,g)!
      expect(j).toBeTruthy()
      expect(j.origem.fatos).toEqual(i.origem.fatos)
      verificarFatos(j,dia0)
      expect(j.alternativas.every(a => finaisDe(j).has(a))).toBe(true)
      expect(cleanInstancia(JSON.parse(JSON.stringify(j)))).toBeTruthy()
      total++
    }
    expect(total).toBeGreaterThan(20)
    console.log('Retificações recompostas após mudança de calendário:', total)
  })

  it('o segundo capítulo mantém a vida, o fato, a opção anterior e a espera em dias jogados, mesmo após ausência', () => {
    const f = HISTORIAS.find(f => f.id === 'dir-historia-entrelinhas')!, i = amostras(f)[0]
    let w = play(mundo(i),i,caminhos[f.id].b)
    const g = ganchosPendentes(w)[0], dia = somarDias(dia0,30)
    const c = contextoComEstado(em(dia),w), s = { ...i.slots, incidente: f.slots.incidentes.find(x => x.id === 'segunda-pagina')! }
    expect(elegivel(w,f,s,c,g)).toBe(false) // passou um mês, mas nenhum novo dia jogado
    w = sessao(w,em(dia),2,[f])
    const ii = w.instancias.find(x => x.ganchoDe === g.id)!
    expect(ii.def.titulo.split(' · ')[1]).toBe(i.def.titulo.split(' · ')[1])
    expect(ii.origem.fatos).toEqual(i.origem.fatos)
    expect(ii.resumo).toContain('Depois da leitura em voz alta')
    expect(ii.def.nos[0].saidas.some(x => x.id === 'lembrar-fato')).toBe(true)
    expect(finaisDe(ii).size).toBe(3)
    w = play(w,ii,caminhos[f.id].a,dia,recursos(2))
    expect(ganchosPendentes(w)).toEqual([])
    expect(descobertasDe(w,'de')).toHaveLength(1)
    expect(descobertasDe(w,'de')[0].aventura.id).toBe(i.id) // mantém a primeira descoberta
    expect(fatosDe(w)['historia:' + i.id + ':status'].valor).toBe('carta-reservada')
  })

  it('um fato aprendido em Lenda abre uma opção em outra família, sem editar os snapshots antigos', () => {
    const lenda = HISTORIAS.find(f => f.id === 'dir-historia-lenda')!
    const i = amostras(lenda).find(i => i.origem.fatos.includes('fato-fr-baechle-funcoes'))!
    const w = play(mundo(i),i,caminhos[lenda.id].a)
    const historia = HISTORIAS.find(f => f.id === 'dir-historia-entrelinhas')!, c = em(somarDias(dia0,1))
    const s = combinacoes(historia).find(s => s.incidente.id === 'primeira-pagina' && s.pessoa.id === 'dr-lenz' && s.lugar.id === 'archiv')!
    const candidatas = Array.from({length: 40}, (_,k) => compilar(historia,s,c,'dir-outra-2026-12-06-0',k)!)
    const antes = candidatas.find(i => i.origem.fatos[0] === 'fato-fr-baechle-funcoes')!
    expect(antes.def.nos[0].saidas.find(e => e.id === 'lembrar-fato')).toBeUndefined()
    const depois = compilar(historia,s,contextoComEstado(c,w),antes.id,antes.semente)!
    expect(depois.origem.fatos).toEqual(antes.origem.fatos)
    expect(depois.origem.padroes).toContain('bib-conhecimento-e-chave')
    expect(depois.def.nos[0].saidas.find(e => e.id === 'lembrar-fato')).toBeDefined()
    const ambos = { ...w, instancias: [...w.instancias,depois] }
    const fim = play(ambos,depois,['lembrar-fato','recado-almanaque','vida-mesa'],depois.momento.dia,recursos(2))
    expect(iPor(fim,depois).estado).toBe('concluida')
    expect(descobertasDe(fim,'de')).toHaveLength(i.origem.fatos.length)
    expect(iPor(fim,i).def).toEqual(i.def)
  })
})
