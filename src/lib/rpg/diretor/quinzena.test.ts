// Playtest de direção: mesmo núcleo, grafos e recibos do Diário; sem inventar fatos.
import { expect, it } from 'vitest'
import { emptyInventory } from '../items'
import { emptyWorld, lembranca } from '../bonds'
import { WORLD_CATALOG, MEMORIA_MUNDO } from '../stories'
import { options, step, type Run } from '../quest'
import { writeFileSync } from 'node:fs'
import { padraoPorId } from '../biblioteca'
import { fatoPorId } from '../cultura'
import { ROTINAS_CIDADE } from './rotinas'
import { encontrosNaRua } from './rua'
import { novidadesDiretor } from '../acontecimentos'
import { placeMarks } from '../../../views/world3d/hud/places'
import { DE_WORLD } from '../../world/worlds'
import { sessao, vazio, contextoEm, somarDias, transicao, jogar, reconciliar, confirmarIntegracao, ganchosPendentes, ultimaConsequencia, diasEntre, type EstadoDiretor, type Recursos, type Instancia, type Comando, type Familia, FAMILIAS, fatosDe, contextoComEstado, compilar, combinacoes, ofertasNoDia, totalAbertas, cleanInstancia, cleanEstado } from './index'

const recursos = (): Recursos => ({ inv: emptyInventory(), bonds: emptyWorld(), skills: {}, prov: {} })
const sementes = ['ponte', 'janela', 'papel', 'sino', 'luz']
const contexto = (r: Recursos, dia: string, s: number) => contextoEm(new Date(dia + 'T10:00:00'), r, 'de', s % 2 ? 'B1' : 'A0', { preferencias: s % 2 ? ['misterio'] : ['ajuda'] })
function comando(w: EstadoDiretor, i: Instancia, c: Comando, dia: string, r: Recursos) {
  const x = transicao(w, i.id, c, dia, r.bonds.dia)
  if (x.ok === false) throw new Error(x.motivo)
  return x.estado
}
function caminho(i: Instancia, fim: string, r: Recursos, preferir?: string): string[] {
  const fila: { run: Run; passos: string[] }[] = [{ run: i.run, passos: [] }]
  const visitados = new Set<string>()
  for (const { run, passos } of fila) {
    if (run.no === fim) return passos
    const k = JSON.stringify([run.no, run.flags])
    if (visitados.has(k)) continue
    visitados.add(k)
    for (const { edge, bloqueio } of options(i.def, run, r.inv, {}).sort((a,b) => Number(b.edge.id === preferir) - Number(a.edge.id === preferir))) {
      if (bloqueio || edge.assistida) continue
      const x = step(i.def, WORLD_CATALOG, run, r.inv, edge.id, {})
      if (x.ok) fila.push({ run: x.run, passos: [...passos, edge.id] })
    }
  }
  throw new Error('Sem rota: ' + i.familia + '/' + fim)
}
function fechar(w: EstadoDiretor, i: Instancia, fim: string, dia: string, r: Recursos, preferir?: string) {
  for (const edge of caminho(i, fim, r, preferir)) {
    const atual = w.instancias.find(x => x.id === i.id)!
    const x = jogar(w, i.id, atual.run.no, edge, dia, Date.parse(dia + 'T10:00:00Z'), r, {})
    if (x.ok === false) throw new Error(x.motivo)
    w = x.estado
  }
  return w
}

it('cinco quinzenas de jogo (diário, caminhos e continuidade)', () => {
  const tabela: string[] = ['# Cinco sementes × 14 dias', '', '| Semente | Dia | Ofertas (família / pessoa / lugar / objeto / tom) | Padrões recuperados | Fatos recuperados |', '|---|---|---|---|---|']
  const diario: string[] = []
  const sequences = new Set<string>()
  const escolhas = new Set<string>()
  const combinacoesVistas = new Set<string>()
  const padroes = new Set<string>(), fatos = new Set<string>()
  let retomados = 0, total = 0
  function atualizar(w: EstadoDiretor, r: Recursos, dia: string, s: number) {
    const novo = reconciliar(w, r)
    const confirmado = confirmarIntegracao(w, new Set(w.instancias.flatMap(i => i.evidencias.map(e => e.id))))
    return { w: sessao(confirmado, contexto(novo, dia, s), novo.bonds.dia), r: novo }
  }
  for (const [s, seed] of sementes.entries()) {
    let w = vazio(seed), r = recursos()
    diario.push('## ' + seed)
    for (let n = 0; n < 14; n++) {
      const dia = somarDias('2026-12-05', n)
      r = { ...r, bonds: { ...r.bonds, dia: n + 1 } }
      const c = contexto(r, dia, s)
      w = sessao(w, c, n + 1)
      diario.push('\n### ' + dia, ...(w.visita?.novidades || []))
      // Intercalar arquivo/abandono/retomada, recusa, uma falha e duas rotas de sucesso.
      for (const i of w.instancias.filter(i => i.estado === 'arquivada' || i.estado === 'abandonada')) {
        if (w.instancias.filter(x => x.estado === 'aceita' || x.estado === 'oferecida').length >= 3) break
        w = comando(w, i, 'retomar', dia, r)
        w = fechar(w, w.instancias.find(x => x.id === i.id)!, i.alternativas[0], dia, r)
      }
      ;({ w, r } = atualizar(w, r, dia, s))
      const vistos = new Set<string>()
      let j = 0
      while (true) {
        const i = w.instancias.find(i => i.estado === 'oferecida' && !vistos.has(i.id))
        if (!i) break
        vistos.add(i.id)
        const modo = (n * 2 + j++ + s) % 9
        diario.push('**' + i.def.titulo + '** — ' + i.resumo)
        if (modo === 3) w = comando(w, i, 'recusar', dia, r)
        else if (modo === 5) w = comando(w, i, 'arquivar', dia, r)
        else if (modo === 7) { /* deixar a rua seguir seu curso */ }
        else {
          w = comando(w, i, 'aceitar', dia, r)
          if (modo === 6) w = comando(w, i, 'abandonar', dia, r)
          else w = fechar(w, i, modo === 2 ? Object.keys(i.desfechos).find(k => i.desfechos[k].estado === 'falhou')! : i.alternativas[modo % 2], dia, r)
        }
        ;({ w, r } = atualizar(w, r, dia, s))
      }
      r = reconciliar(w, r)
      w = confirmarIntegracao(w, new Set(w.instancias.flatMap(i => i.evidencias.map(e => e.id))))
      const ofertas = w.instancias.filter(i => i.momento.dia === dia)
      for (const i of w.instancias.filter(i => i.historico.some(h => h.dia === dia && h.marco !== 'oferta'))) {
        const passos = i.historico.filter(h => h.dia === dia && h.marco !== 'oferta').map(h => h.edge || h.marco)
        const con = i.recibos.some(x => x.dia === dia) ? ultimaConsequencia(i)?.texto : ''
        diario.push(`- ${i.def.titulo} · ${passos.join(' → ')} · ${i.estado}${con ? ' — ' + con : ''}`)
      }
      const cell = (xs: string[]) => xs.join('<br>') || '—'
      tabela.push('| ' + [seed, dia, cell(ofertas.map(i => ['`'+i.id+'`', i.familia, i.slots.incidente.id, i.slots.pessoa.nome, i.slots.lugar.id, i.slots.objeto.id, i.tom, i.ganchoDe ? 'continuação' : ''].filter(Boolean).join(' / '))), cell(ofertas.map(i => i.origem.padroes.join(', ') || '—')), cell(ofertas.map(i => i.origem.fatos.join(', ') || '—'))].join(' | ') + ' |')
      total += ofertas.length
      expect(ofertas.length).toBeLessThanOrEqual(2)
      expect(totalAbertas(w)).toBeLessThanOrEqual(3)
      for (const i of ofertas) {
        combinacoesVistas.add([i.familia, i.slots.incidente.id, i.slots.pessoa.id, i.slots.lugar.id, i.slots.objeto.id].join('/'))
        expect(i.origem.padroes.length, i.familia).toBeGreaterThan(0)
        for (const p of i.origem.padroes) { expect(padraoPorId(p)).toBeTruthy(); padroes.add(p) }
        for (const f of i.origem.fatos) { expect(fatoPorId(f, i.lingua, i.def.casa)).toBeTruthy(); fatos.add(f) }
      }
      for (const i of ofertas) for (const ant of w.instancias.filter(x => x.id !== i.id && diasEntre(x.momento.dia, dia) <= 1 &&
        (x.momento.dia < dia || x.id < i.id))) {
        if (i.ganchoDe?.startsWith('dir:' + ant.id + ':')) continue
        if (i.slots.pessoa.id === ant.slots.pessoa.id || i.slots.lugar.id === ant.slots.lugar.id || i.tom === ant.tom)
          throw new Error('Repetição consecutiva: ' + ant.familia + ' → ' + i.familia)
      }
    }
    const usadas = w.instancias.filter(i => i.ganchoDe)
    for (const i of usadas) {
      const anterior = w.instancias.find(a => i.ganchoDe!.startsWith('dir:'+a.id+':'))!
      expect(anterior, i.ganchoDe).toBeTruthy()
      const recibo = anterior.recibos.find(r => i.ganchoDe === 'dir:' + anterior.id + ':' + r.chave)!
      const gancho = recibo.chave === 'final' ? anterior.desfechos[recibo.final!].gancho : anterior[recibo.chave].gancho
      expect(gancho).toBeDefined()
      expect(i.momento.dia >= somarDias(recibo.dia, gancho!.esperaDias)).toBe(true)
      if (gancho!.objeto) expect(i.slots.objeto.id).toBe(gancho!.objeto)
      if (gancho!.pessoa) expect(i.slots.pessoa.id).toBe(gancho!.pessoa)
      if (gancho!.lugar) expect(i.slots.lugar.id).toBe(gancho!.lugar)
      if (i.familia.startsWith('dir-historia-') && anterior.familia === i.familia) expect(i.origem.fatos).toEqual(anterior.origem.fatos)
    }
    retomados += usadas.length
    expect(usadas.length, seed).toBeGreaterThan(3)
    expect(new Set(w.instancias.map(i => i.natureza))).toEqual(new Set(['ajuda', 'misterio', 'encontro']))
    expect(w.instancias.filter(i => i.familia === 'dir-advento')).toHaveLength(1)
    expect(w.instancias.some(i => i.natureza === 'encontro' && i.ganchoDe), seed).toBe(true)
    for (const i of w.instancias) {
      i.historico.forEach(h => escolhas.add(h.marco))
      escolhas.add(i.estado)
      expect(cleanInstancia(JSON.parse(JSON.stringify(i)))?.estado).toBe(i.estado)
    }
    const atrasados = ganchosPendentes(w).filter(g => diasEntre(g.prontoEm, '2026-12-18') >= 4 && (g.prontoNoDiaJogado ?? 0) <= 14)
    expect(atrasados, seed + ' · promessas antigas não retomadas').toEqual([])
    expect(reconciliar(w, r)).toEqual(r)
    diario.push('Naturezas: ' + [...new Set(w.instancias.map(i => i.natureza))].join(', '),
      'Ganchos retomados: ' + usadas.length + ' · pendentes: ' + ganchosPendentes(w).map(g => g.familia + '/' + g.incidente + ' (' + g.prontoEm + ')').join(', '), 'Bolsa: ' + JSON.stringify(r.inv.items))
    sequences.add(w.instancias.map(i => i.familia + '/' + i.slots.objeto.id).join(','))
  }
  expect(sequences.size).toBe(5)
  for (const e of ['aceitar','recusar','arquivar','retomar','abandonar','falhou']) expect(escolhas.has(e), e).toBe(true)
  const resumo = `${total} ofertas em 70 dias, ${combinacoesVistas.size} combinações de slots distintas, ${padroes.size} padrões, ${fatos.size} fatos, ${retomados} ganchos retomados.`
  tabela.push('', resumo)
  diario.push(resumo)
  console.log(resumo)
  const prefixo = (globalThis as unknown as { process?: { env: Record<string, string> } }).process?.env.DIRETOR_RELATORIO
  if (prefixo) {
    writeFileSync(prefixo + '-tabela.md', tabela.join('\n') + '\n')
    writeFileSync(prefixo + '-diario.md', diario.join('\n\n') + '\n')
  }
  if (prefixo) console.log(diario.join('\n'))
}, 90_000)

const relatorio = (globalThis as unknown as { process?: { env: Record<string, string> } }).process?.env.DIRETOR_RELATORIO
const D0 = '2026-12-07'
const familia = (id: string) => FAMILIAS.find(f => f.id === id)!
function ofertar(w: EstadoDiretor, r: Recursos, id: string, dia: string, hora = 10, filtrar?: (f: Familia) => Familia) {
  const f = familia(id)
  const c = contextoEm(new Date(dia + 'T' + String(hora).padStart(2, '0') + ':00:00'), r, 'de', 'A0')
  const novo = sessao(w, c, r.bonds.dia, [filtrar ? filtrar(f) : f])
  const i = novo.instancias.find(i => i.familia === id && i.momento.dia === dia && !w.instancias.some(x => x.id === i.id))
  expect(i, id + ' em ' + dia).toBeDefined()
  return { w: novo, i: i! }
}
const dias = (n: number) => somarDias(D0, n)
const comDia = (r: Recursos, dia: number): Recursos => ({ ...r, bonds: { ...r.bonds, dia } })
function resolver(w: EstadoDiretor, i: Instancia, fim: string, r: Recursos, dia = i.momento.dia, preferir?: string) {
  w = comando(w, i, 'aceitar', dia, r)
  w = fechar(w, w.instancias.find(x => x.id === i.id)!, fim, dia, r, preferir)
  const jogado = w.instancias.find(x => x.id === i.id)!
  expect(jogado.run.no).toBe(fim)
  if (preferir) expect(jogado.historico.some(h => h.edge === preferir)).toBe(true)
  const novo = reconciliar(w, r)
  return { w: confirmarIntegracao(w, new Set(w.instancias.flatMap(i => i.evidencias.map(e => e.id)))), r: novo, i: jogado }
}
const recorte = (npc?: string, incidente?: string) => (f: Familia): Familia => ({
  ...f, slots: { ...f.slots,
    pessoas: npc ? f.slots.pessoas.filter(p => p.id === npc) : f.slots.pessoas,
    incidentes: incidente ? f.slots.incidentes.filter(i => i.id === incidente) : f.slots.incidentes },
})

it('fios cruzados: recibos de nove caminhos reais mudam ofertas, falas, caminhos e lembranças', () => {
  const diario = ['# Fios do mundo — cenas jogadas', 'As cenas abaixo foram selecionadas por família para tornar as ligações auditáveis. Não há injeção de recibos, fatos, prêmios ou estado de conclusão.']
  const r0 = comDia(recursos(), 1)
  function registrar(titulo: string, a: Instancia, b: Instancia, detalhe: string) {
    diario.push('## ' + titulo, `**${a.momento.dia} · ${a.def.titulo}** (${a.slots.pessoa.nome}) — ${ultimaConsequencia(a)?.texto}`, `**${b.momento.dia} · ${b.def.titulo}** (${b.slots.pessoa.nome}) — ${b.resumo}`, detalhe)
  }
  {
    const a = ofertar(vazio('agua'), r0, 'dir-barquinho', D0, 10, recorte(undefined, 'fugiu'))
    const jogado = resolver(a.w, a.i, 'observado', r0)
    expect(fatosDe(jogado.w)['conhecimento:linha-da-agua']?.instancia).toBe(a.i.id)
    const b = ofertar(jogado.w, comDia(jogado.r, 2), 'dir-vestigios', dias(3))
    expect(b.i.resumo).toContain('linha da água aprendida antes')
    const fim = resolver(b.w, b.i, b.i.alternativas[0], comDia(jogado.r, 2))
    registrar('1. A marca da água abre os versos', jogado.i, b.i, ultimaConsequencia(fim.i)!.texto)
  }
  {
    const a = ofertar(vazio('achados'), r0, 'dir-achados', D0)
    const jogado = resolver(a.w, a.i, 'mural', r0)
    const b = ofertar(jogado.w, comDia(jogado.r, 2), 'dir-caderno', dias(3))
    expect(b.i.alternativas).toContain('mural-gestos')
    const fim = resolver(b.w, b.i, 'mural-gestos', comDia(jogado.r, 2))
    registrar('2. Achados → página sem nomes', jogado.i, b.i, ultimaConsequencia(fim.i)!.texto)
  }
  {
    const a = ofertar(vazio('flores'), r0, 'dir-balcao', D0, 10, recorte('cidade-res-maurer', 'reserva'))
    const jogado = resolver(a.w, a.i, 'horario', r0)
    const b = ofertar(jogado.w, comDia(jogado.r, 2), 'dir-mural', dias(2))
    expect(b.i.ganchoDe).toBe('dir:' + a.i.id + ':final')
    expect(b.i.slots.objeto.id).toBe('retirada')
    const fim = resolver(b.w, b.i, 'publicado', comDia(jogado.r, 2))
    registrar('3. O cartão de retirada chega ao mural', jogado.i, b.i, ultimaConsequencia(fim.i)!.texto)
    const c = ofertar(fim.w, comDia(fim.r, 3), 'dir-advento', dias(4))
    expect(c.i.resumo).toContain('Maurer reconhece você da banca de flores')
    expect(c.i.alternativas).toContain('duas-filas')
    const final = resolver(c.w, c.i, 'duas-filas', comDia(fim.r, 3))
    registrar('4. A florista reutiliza a ideia na festa', jogado.i, c.i, ultimaConsequencia(final.i)!.texto)
    expect(lembranca(final.r.bonds, final.i.slots.pessoa.id, MEMORIA_MUNDO[final.i.slots.pessoa.id])?.fala.pt).toBeTruthy()
  }
  {
    const a = ofertar(vazio('oficio'), r0, 'dir-oficina', D0)
    const jogado = resolver(a.w, a.i, 'ajustado', r0)
    const b = ofertar(jogado.w, comDia(jogado.r, 2), 'dir-walz', dias(3), 15)
    const primeiro = resolver(b.w, b.i, 'amostra', comDia(jogado.r, 2))
    const c = ofertar(primeiro.w, comDia(primeiro.r, 3), 'dir-walz', dias(5))
    expect(c.i.alternativas).toContain('orientou')
    const fim = resolver(c.w, c.i, 'orientou', comDia(primeiro.r, 3))
    registrar('5. Oficina → Joris deixa o jogador ensinar', jogado.i, c.i, ultimaConsequencia(fim.i)!.texto)
  }
  {
    const resultados: string[] = []
    for (const rota of ['legenda', 'engano']) {
      const a = ofertar(vazio('etiqueta'), r0, 'dir-historia-exposicao', D0)
      const jogado = resolver(a.w, a.i, rota, r0)
      const b = ofertar(jogado.w, comDia(jogado.r, 2), 'dir-walz', dias(3), 15)
      expect(b.i.resumo).toContain('A curadora contou a história da vitrine')
      expect(b.i.resumo).toContain(rota === 'legenda' ? 'Ein Muster, kein Meisterbrief!' : 'Ist das ein Original?')
      const primeiro = resolver(b.w, b.i, 'escutou', comDia(jogado.r, 2))
      const c = ofertar(primeiro.w, comDia(primeiro.r, 3), 'dir-walz', dias(5))
      expect(c.i.def.nos[0].saidas.some(e => e.id === 'etiqueta-amostra')).toBe(rota === 'legenda')
      resultados.push(c.i.resumo)
      const fim = resolver(c.w, c.i, 'testemunha', comDia(primeiro.r, 3), c.i.momento.dia, rota === 'legenda' ? 'etiqueta-amostra' : undefined)
      registrar('6. Mostra de papel → Joris · ' + rota, jogado.i, c.i,
        (rota === 'legenda' ? 'Nova ação no grafo: etiqueta-amostra. ' : 'A ação extra não está aberta; a pergunta vira a piada. ') + ultimaConsequencia(fim.i)!.texto)
      expect(lembranca(jogado.r.bonds, a.i.slots.pessoa.id, MEMORIA_MUNDO[a.i.slots.pessoa.id])?.fala.pt).toBeTruthy()
    }
    expect(resultados[0]).not.toBe(resultados[1])
  }
  {
    const a = ofertar(vazio('desenho'), r0, 'dir-desenhista', D0)
    const jogado = resolver(a.w, a.i, 'legendado', r0)
    const b = ofertar(jogado.w, comDia(jogado.r, 2), 'dir-historia-exposicao', dias(3))
    expect(b.i.resumo).toContain('Iris emprestou a ideia')
    expect(b.i.def.nos.flatMap(n => n.saidas).some(e => e.id === 'expo-iris')).toBe(true)
    const fim = resolver(b.w, b.i, 'consulta', comDia(jogado.r, 2), b.i.momento.dia, 'expo-iris')
    registrar('7. Esboços de Iris → mesa universitária', jogado.i, b.i, ultimaConsequencia(fim.i)!.texto)
  }
  {
    const a = ofertar(vazio('abrigo'), r0, 'dir-mural', D0)
    const jogado = resolver(a.w, a.i, 'conversa', r0)
    const b = ofertar(jogado.w, comDia(jogado.r, 2), 'dir-abrigo', dias(3))
    expect(b.i.ganchoDe).toBe('dir:' + a.i.id + ':final')
    expect(b.i.resumo).toContain('aviso do mural')
    const fim = resolver(b.w, b.i, b.i.alternativas[0], comDia(jogado.r, 2))
    registrar('8. O mural reúne vizinhos no abrigo', jogado.i, b.i, ultimaConsequencia(fim.i)!.texto)
  }
  {
    const a = ofertar(vazio('regata'), r0, 'dir-barquinho', D0, 10, recorte(undefined, 'fugiu'))
    const w = comando(a.w, a.i, 'recusar', D0, r0)
    const b = ofertar(w, comDia(reconciliar(w, r0), 2), 'dir-barquinho', dias(3))
    expect(b.i.resumo).toContain('resolveram o incidente sem você')
    const fim = resolver(b.w, b.i, 'cronica', comDia(reconciliar(w, r0), 2))
    const c = ofertar(fim.w, comDia(fim.r, 3), 'dir-walz', dias(5), 15)
    expect(c.i.resumo).toContain('Você estava na corrida de barquinhos')
    registrar('9. Recusa respeitada → regata → viajante', w.instancias[0], c.i, 'Joris lembra a regata; a recusa anterior não foi uma dívida.')
  }
  if (relatorio) writeFileSync(relatorio + '-fios.md', diario.join('\n\n') + '\n')
  console.log(diario.filter(x => x.startsWith('##')).join('\n'))
}, 30_000)

it('calendário, portas, ausência de 30 dias e reprise preservam o patrimônio e a identidade da oferta', () => {
  const r0 = comDia(recursos(), 1)
  // Toda pessoa ofertável tem exatamente um paradeiro compartilhado com a Cidade.
  for (const f of FAMILIAS) for (const p of f.slots.pessoas)
    expect(ROTINAS_CIDADE.filter(r => r.npc === p.id), p.id).toHaveLength(1)
  const fora = contextoEm(new Date('2027-01-05T10:00:00'), r0, 'de', 'A0')
  expect(sessao(vazio('fora'), fora, 1, [familia('dir-advento')]).instancias).toEqual([])
  // Uma aventura realmente jogada antes de sair, não uma bolsa fabricada no teste.
  const vista = ofertar(vazio('ausencia'), r0, 'dir-historia-achado', '2026-12-21')
  const conquista = resolver(vista.w, vista.i, 'etiqueta', r0)
  expect(conquista.r.inv.items.euro).toBe(2)
  const natal = ofertar(conquista.w, comDia(conquista.r, 2), 'dir-advento', '2026-12-23')
  expect(natal.i.origem.fatos).toContain('fato-fr-advento-madeira')
  const r1 = comDia(conquista.r, 3)
  const a = ofertar(natal.w, r1, 'dir-barquinho', '2026-12-24', 10, recorte(undefined, 'rachou'))
  // Natal já está em reprise; barquinho aceito continua aberto.
  expect(a.w.instancias.find(i => i.id === natal.i.id)?.estado).toBe('arquivada')
  expect(encontrosNaRua(a.w, new Date('2026-12-24T10:00:00')).some(e => e.id === natal.i.id)).toBe(false)
  const aberta = comando(a.w, a.i, 'aceitar', a.i.momento.dia, r1)
  const rua = encontrosNaRua(aberta, new Date('2026-12-24T10:00:00'))
  const hd = new Set((DE_WORLD.decor || []).map(d => d.id))
  const porta = placeMarks(DE_WORLD, hd, rua).find(m => m.id === 'place:werkstatt')!
  expect(porta.go).toBe('#rpg:aventuras:' + a.i.id)
  expect(porta.label).toContain(a.i.def.titulo)
  // Outra oferta fica sem decisão; o gancho da desenhista amadurece na ausência.
  const espera = ofertar(aberta, r1, 'dir-desenhista', '2026-12-25')
  const antes = reconciliar(espera.w, r1)
  const d = '2027-01-24', c = contextoEm(new Date(d + 'T10:00:00'), antes, 'de', 'A0')
  const retorno = sessao(espera.w, c, 4)
  expect(retorno.instancias.find(i => i.id === a.i.id)?.estado).toBe('aceita')
  expect(retorno.instancias.find(i => i.id === natal.i.id)?.estado).toBe('arquivada')
  expect(retorno.instancias.find(i => i.id === espera.i.id)?.estado).toBe('falhou')
  expect(retorno.instancias.some(i => i.ganchoDe === 'dir:' + espera.i.id + ':expiracao')).toBe(true)
  expect(novidadesDiretor(retorno.visita).some(n => n.texto === espera.i.expiracao.texto)).toBe(true)
  expect(retorno.visita?.novidades.some(n => n === espera.i.expiracao.gancho?.texto)).toBe(true)
  expect(ofertasNoDia(retorno, d)).toBeLessThanOrEqual(2)
  expect(retorno.instancias.every(i => i.momento.dia <= '2026-12-25' || i.momento.dia === d)).toBe(true)
  expect(reconciliar(retorno, antes)).toEqual(antes)
  const salva = cleanEstado({ semente: retorno.semente, visita: retorno.visita }, JSON.parse(JSON.stringify(retorno.instancias)), retorno.semente)
  expect(salva.instancias.length).toBe(retorno.instancias.length)
  let w = salva
  // Abra espaço sem perder progresso, e retome a mesma cena natalina no frio de janeiro.
  for (const i of w.instancias.filter(i => i.estado === 'oferecida')) w = comando(w, i, 'arquivar', d, antes)
  w = comando(w, w.instancias.find(i => i.id === natal.i.id)!, 'retomar', d, antes)
  w = fechar(w, w.instancias.find(i => i.id === natal.i.id)!, 'convite', d, antes)
  const final = reconciliar(w, antes)
  expect(final.inv.items['dir-advento-madeira']).toBe(1)
  expect(reconciliar(w, final)).toEqual(final)
  if (relatorio) writeFileSync(relatorio + '-ausencia.md', [
    '# 30 dias ausente e Advento em reprise', 'Última visita: 25/12/2026. Volta: 24/01/2027.', '',
    ...retorno.visita!.novidades.map(n => '- ' + n), '', 'Aventura aceita: ' + a.i.def.titulo + ' (em andamento); patrimônio inalterado: ' + JSON.stringify(antes.inv.items) + '.',
    'Advento: mesma instância em reprise, retomada em janeiro, lembrança recebida uma vez. Nenhuma oferta retroativa.', 'Bolsa final: ' + JSON.stringify(final.inv.items),
  ].join('\n') + '\n')
}, 30_000)

it('falhar numa resposta não repete o mesmo exercício: o mural abre outra forma de participar', () => {
  const r0 = comDia(recursos(), 1)
  const a = ofertar(vazio('gesto'), r0, 'dir-caderno', D0)
  const jogado = resolver(a.w, a.i, 'recuperado', r0)
  const b = ofertar(jogado.w, comDia(jogado.r, 2), 'dir-caderno', dias(1))
  const falhou = resolver(b.w, b.i, 'engano', comDia(jogado.r, 2))
  expect(falhou.i.estado).toBe('falhou')
  expect(ganchosPendentes(falhou.w)).toEqual([])
  expect(fatosDe(falhou.w)['acesso:mural-de-vizinhos']?.instancia).toBe(b.i.id)
  const c = ofertar(falhou.w, comDia(falhou.r, 3), 'dir-mural', dias(3))
  expect(c.i.alternativas).toContain('dupla')
  const fim = resolver(c.w, c.i, 'dupla', comDia(falhou.r, 3))
  expect(fim.i.estado).toBe('concluida')
})
