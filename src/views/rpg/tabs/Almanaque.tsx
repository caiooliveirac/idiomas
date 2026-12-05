// Repertório cultural conquistado, por idioma. Ler/reabrir não concede XP nem prêmios.
import { useEffect, useState } from 'react'
import { speak } from '../../../lib/claude'
import { glossForLine } from '../../../lib/rpg/curriculum'
import { rotulo, type FatoCultural } from '../../../lib/rpg/cultura'
import { carregarDiretor } from '../../../lib/rpg/diretor/save'
import { descobertasDe, type Descoberta } from '../../../lib/rpg/diretor/historia/descobertas'
import { Icon } from '../../world3d/hud/icons'
import { TapText } from '../../WordSheet'
import type { Level } from '../../../lib/languages'

export const diaPt = (dia: string) => dia.split('-').reverse().join('/')

export function FontesCulturais({ fato }: { fato: FatoCultural }) {
  return <ul className="grid gap-1 text-[13px]">
    {fato.fontes.map((fonte, i) => <li key={fonte.url + i}>
      <a className="underline break-words" href={fonte.url} target="_blank" rel="noopener noreferrer">Fonte: {fonte.instituicao}{fato.fontes.length > 1 ? ` (${i + 1})` : ''}</a>
      {fonte.verificacao !== 'consultada' && <span className="text-muted"> ({fonte.verificacao === 'herdada' ? 'referência herdada' : 'consulta indisponível'})</span>}
    </li>)}
  </ul>
}

export function Almanaque({ lingua, nivel }: { lingua: string; nivel: Level }) {
  const [dados, setDados] = useState<{ lingua: string; entradas: Descoberta[] } | null>(null)
  const [erro, setErro] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let ativo = true
    setErro(false)
    setDados(null)
    // O adaptador aguarda as gravações em andamento; não abre sessão nem gera novas ofertas.
    carregarDiretor().then(w => {
      if (ativo) setDados({ lingua, entradas: descobertasDe(w, lingua) })
    }).catch(() => { if (ativo) setErro(true) })
    return () => { ativo = false }
  }, [lingua, retry])

  const entradas = dados?.lingua === lingua ? dados.entradas : null
  const comGlosa = ['A0','A1','A2'].includes(nivel)
  return <section aria-labelledby="almanaque-titulo" className="grid gap-3">
    <header className="border-b pb-2">
      <p className="text-[12px] uppercase tracking-wide text-muted">Conhecimento conquistado</p>
      <h2 id="almanaque-titulo" className="display text-[22px]">Almanaque{lingua === 'de' ? ' de Freiburg' : ''}</h2>
      <p className="text-[13px] text-muted">As referências reais que você descobriu ao concluir aventuras. Pessoas, objetos e desfechos das tramas são ficção do jogo. Uma lenda ou tradição continua com sua própria classe.</p>
    </header>
    {erro ? <div role="alert" className="card p-3">
      <p>Não foi possível ler suas descobertas agora.</p>
      <button className="btn sm mt-2" onClick={() => setRetry(x => x + 1)}>Tentar novamente</button>
    </div> : entradas === null ? <p role="status" className="text-muted">Consultando suas descobertas…</p> : entradas.length === 0 ?
      <p className="card p-3 text-muted">Ainda não há descobertas culturais nesta língua. Ao concluir uma investigação histórica, suas referências ficam aqui, disponíveis nas próximas aventuras.</p> : <>
        <p className="text-[13px] text-muted">{entradas.length} {entradas.length === 1 ? 'descoberta' : 'descobertas'} · sem repetição de fichas</p>
        {entradas.map(({ fato, aventura, dia }) => <article data-fato-id={fato.id} key={fato.id} className="card p-3 grid gap-2 min-w-0">
          <div className="flex items-center flex-wrap gap-2 text-[12.5px]">
            <span className="rounded-full border px-2 py-0.5 font-semibold">{rotulo(fato.classe)}</span>
            <span className="text-muted">{fato.classe === 'tradicao' || fato.classe === 'lenda' ? 'Confiança no registro:' : 'Certeza'} {fato.certeza === 'media' ? 'média' : fato.certeza} · {fato.lugares[0].nome}</span>
          </div>
          <div lang={lingua}><TapText text={fato.de} glossFor={glossForLine(lingua, fato.de)} className="text-[16px] leading-snug" /></div>
          {comGlosa ? <p className="text-[13px] text-muted">{fato.pt}</p> :
            <details className="text-[13px] text-muted"><summary>Glosa em português</summary><p>{fato.pt}</p></details>}
          {fato.classe === 'lenda' && <p className="text-[12.5px] text-muted">A fonte registra a lenda, não comprova os acontecimentos narrados.</p>}
          <p className="text-[13px]"><b>Descoberto em:</b> {aventura.def.titulo} · {aventura.slots.pessoa.nome} · {diaPt(dia)}</p>
          <div className="flex items-center flex-wrap gap-2">
            <button className="btn sm ghost" onClick={() => speak([{ text: fato.de, language: lingua }], lingua).catch(() => {})}><Icon n="sound" size={16} /> Ouvir</button>
            <FontesCulturais fato={fato} />
          </div>
          <details className="text-[13px] text-muted">
            <summary>Contexto e limites da referência</summary>
            <p className="mt-1">{fato.texto}</p><p>{fato.contexto}</p>
          </details>
        </article>)}
      </>}
  </section>
}
