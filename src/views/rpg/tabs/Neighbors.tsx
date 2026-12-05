// Aba Pessoas (frente "vínculos, família e vizinhos").
import type { Inventory } from '../../../lib/rpg/items'
import type { Provenance } from '../../../lib/rpg/provenance'
import { RevisaoPessoas } from '../revisao/Encontro'
import { Icon } from '../../world3d/hud/icons'
import { app } from '../../../state'
import { speak } from '../../../lib/claude'
import { TapText } from '../../WordSheet'
import { levelForCefr } from '../../../lib/rpg/pilotLines'
import { glossForLine } from '../../../lib/rpg/curriculum'
import { acompanhar, convites, disponiveis, lembranca, responder, type BondWorld, type Greeting } from '../../../lib/rpg/bonds'
import { paradeiroCidade } from '../../../lib/rpg/diretor/rotinas'
import { memoriaDaSegundaCadeira } from '../../../lib/rpg/packs/lanternaVida'
import { BONDS, MEMORIA_MUNDO, SAUDACOES, WORLD_NPCS } from '../../../lib/rpg/stories'

// Vizinhos (RPG-23): quem você conhece, o que lembram de você e os capítulos que eles propõem.
// Recusar não custa nada e não volta como cobrança; o que foi recusado dá para pedir depois.
const b0lingua = (npc: string) => WORLD_NPCS[npc]?.lingua || 'de'

export function Neighbors({ w, greet, current, lang, inv, prov, onDireta, onPlay, onChange }: { w: BondWorld | null; greet: Record<string, Greeting>; current: string; lang: string; inv: Inventory; prov: Provenance; onDireta: () => void; onPlay: (questId: string) => void; onChange: (w: BondWorld) => void }) {
  if (!w) return <p className="text-muted">Batendo na porta…</p>
  // quem lembra de alguma aventura com você: a fala sai do fato mais recente que tem fala
  const lembram = Object.entries(MEMORIA_MUNDO).map(([npc, falas]) => {
    const m = lembranca(w, npc, falas)
    return m ? { npc, fala: m.fato === 'lanterna-segunda-cadeira' ? memoriaDaSegundaCadeira(inv, prov, w, levelForCefr(app.global.langs.de?.level)) : m.fala } : null
  }).filter(Boolean) as { npc: string; fala: { de: string; pt: string } }[]
  const agora = new Date()
  // onde achar a pessoa agora (rotina compartilhada, routines.ts)
  const onde = (npc: string) => {
    if (npc === 'dir-joris-beck' && w.bonds[npc]?.memoria.some(m => m.fato === 'dir-walz-partida'))
      return <p className="text-[12.5px] text-muted">Joris seguiu viagem. A lembrança dele fica aqui.</p>
    const o = paradeiroCidade(npc, agora)
    if (!o) return null
    return <p className="text-[12.5px] text-muted flex gap-1.5 items-baseline"><Icon n="map" size={14} /><span>{WORLD_NPCS[npc]?.nome}: {o.trabalhando ? `agora ${o.faz}, ${o.lugar.nome}` : o.faz}.</span></p>
  }
  return (
    <RevisaoPessoas key={lang} lang={lang} w={w} inv={inv} prov={prov} onChange={onChange} onDireta={onDireta} onHistoria={onPlay}>
    <div className="grid gap-4">
      {lembram.length > 0 && <section className="grid gap-2">
        <h3 className="display text-[17px]">Quem lembra de você</h3>
        {lembram.map(({ npc, fala }) => <div key={npc} className="card p-3">
          <p className="text-[12.5px] text-muted mb-1">{WORLD_NPCS[npc]?.nome}, {WORLD_NPCS[npc]?.papel}</p>
          {b0lingua(npc) === app.global.current ? <TapText text={fala.de} glossFor={glossForLine(b0lingua(npc), fala.de) as any} className="text-[16px] leading-snug" /> : <p lang={b0lingua(npc)} className="text-[16px] leading-snug">{fala.de}</p>}
          {fala.pt && <p className="text-[13px] text-muted mt-1">{fala.pt}</p>}
          <button className="btn sm mt-2" onClick={() => speak([{ text: fala.de, voice: `npc:${npc}`, language: b0lingua(npc) }], b0lingua(npc)).catch(() => {})}><Icon n="sound" size={16} /> Ouvir</button>
          {onde(npc)}
        </div>)}
      </section>}
      {BONDS.map(b => {
        const st = w.bonds[b.id]
        const g = SAUDACOES[b.id]?.[greet[b.id] || 'rotina']
        const convite = convites([b], w)[0]?.capitulo
        const pedir = disponiveis(b, w).filter(c => c.id !== convite?.id)
        const andamento = b.capitulos.filter(c => st?.capitulos[c.id] === 'aceito')
        const feitos = b.capitulos.filter(c => st?.capitulos[c.id] === 'feito')
        const podeCompanhia = b.capitulos.some(c => c.companheiro && st?.capitulos[c.id] === 'feito')
        const who = WORLD_NPCS[b.npc]
        const tappable = b.lingua === app.global.current
        return (
          <section key={b.id} className="grid gap-2">
            <h3 className="display text-[17px]">{b.nome}</h3>
            {g && <div className="card p-3">
              <p className="text-[12.5px] text-muted mb-1">{who?.nome}, {who?.papel}</p>
              {tappable ? <TapText text={g.de} glossFor={glossForLine(b.lingua, g.de) as any} className="text-[16px] leading-snug" /> : <p lang={b.lingua} className="text-[16px] leading-snug">{g.de}</p>}
              {g.pt && <p className="text-[13px] text-muted mt-1">{g.pt}</p>}
              <button className="btn sm mt-2" onClick={() => speak([{ text: g.de, voice: `npc:${b.npc}`, language: b.lingua }], b.lingua).catch(() => {})}><Icon n="sound" size={16} /> Ouvir</button>
            </div>}
            {[b.npc, b.responsavel].filter((x, i, a): x is string => !!x && a.indexOf(x) === i).map(n => <div key={n}>{onde(n)}</div>)}
            {convite && (
              <div className="card p-3 grid gap-2">
                <p className="text-[14.5px]"><b>{convite.titulo}.</b> {convite.convite}</p>
                <div className="flex flex-wrap gap-2">
                  <button className="btn" onClick={() => { onChange(responder(w, b.id, convite.id, 'aceitar')); onPlay(convite.quest) }}>Aceitar</button>
                  <button className="btn ghost" onClick={() => onChange(responder(w, b.id, convite.id, 'recusar'))}>Agora não</button>
                </div>
              </div>
            )}
            {andamento.map(c => <button key={c.id} className="btn justify-start" disabled={current === c.quest} onClick={() => onPlay(c.quest)}><Icon n="scroll" size={18} /> Continuar: {c.titulo}</button>)}
            {pedir.map(c => <button key={c.id} className="btn ghost justify-start" onClick={() => { onChange(responder(w, b.id, c.id, 'aceitar')); onPlay(c.quest) }}><Icon n="chat" size={18} /> Propor {who?.nome?.startsWith('Sua ') ? `à ${who.nome.toLowerCase()}` : `a ${who?.nome}`}: {c.titulo}</button>)}
            {feitos.length > 0 && <ul className="grid gap-1 text-[13.5px]">{feitos.map(c => <li key={c.id} className="flex gap-2 items-baseline"><Icon n="check" size={15} />{c.titulo}</li>)}</ul>}
            {podeCompanhia && (
              <label className="flex gap-2 items-center text-[14px]">
                <input type="checkbox" checked={!!st?.companheiro} onChange={e => onChange(acompanhar(w, b, e.target.checked))} />
                {b.companhia ? `${b.companhia[0].toUpperCase()}${b.companhia.slice(1)} vai com você pelo mundo e abre caminhos novos nas histórias` : `Companhia pelo mundo (${who?.nome})`}
              </label>
            )}
            <p className="text-[12.5px] text-muted">Sem pressa: os capítulos esperam você. Ninguém fica doente, triste ou bravo se você passar um tempo fora, e recusar um convite não custa nada.</p>
          </section>
        )
      })}
    </div>
    </RevisaoPessoas>
  )
}
