import { useEffect, useRef, useState } from 'react'
import { segundaDe, somarDias, somarMeses } from '../core/datas.ts'
import { aoMudar, nomeDoMes, useBase, type DadosMes } from './comum.tsx'
import { api } from './kit/api.ts'
import { Icone } from './kit/ui.tsx'

const ordem = (mes: string) => Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5))

/** Quanto da capacidade cada mês ocupa. Como na semana ISO, a semana conta no mês da quinta-feira dela. */
function useCargas(meses: string[]) {
  const [cargas, setCargas] = useState<Record<string, number>>({})
  const chave = meses.join()
  useEffect(() => {
    let vale = true
    const buscar = async () => {
      const pares = await Promise.all(chave.split(',').map(async (mes) => {
        const { lotacoes } = await api<DadosMes>(`/api/calendario?mes=${mes}`)
        const minhas = lotacoes.filter((l) => somarDias(segundaDe(l.semana), 3).startsWith(mes))
        const soma = (k: 'carga' | 'capacidade') => minhas.reduce((s, l) => s + l[k], 0)
        return [mes, soma('capacidade') ? soma('carga') / soma('capacidade') : 0] as const
      }))
      if (vale) setCargas(Object.fromEntries(pares))
    }
    // A carga é complemento: se falhar, a fita continua navegando sem ela.
    const tentar = () => buscar().catch(() => {})
    void tentar()
    const sair = aoMudar(tentar)
    return () => { vale = false; sair() }
  }, [chave])
  return cargas
}

export function Fita({ mes, alvo }: { mes: string; alvo: (mes: string) => string }) {
  const { base } = useBase()
  const atual = base.hoje.slice(0, 7)
  const inicio = somarMeses(atual, -3)
  const de = somarMeses(inicio, Math.floor((ordem(mes) - ordem(inicio)) / 12) * 12)
  const meses = Array.from({ length: 12 }, (_, i) => somarMeses(de, i))
  const cargas = useCargas(meses)
  const lista = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const ol = lista.current!
    const a = ol.querySelector<HTMLElement>('[aria-current]')
    if (a && ol.scrollWidth > ol.clientWidth) ol.scrollLeft = a.offsetLeft - (ol.clientWidth - a.offsetWidth) / 2
  }, [mes])
  return (
    <nav className="fita" aria-label="Meses">
      <a className="simbolo" href="#/" aria-label="Calendário de Marketing" title="Calendário de Marketing"><Simbolo /></a>
      <a className="fita-seta" href={`#${alvo(somarMeses(mes, -12))}`} aria-label="Um ano antes"><Icone nome="cima" tam={14} /></a>
      <ol ref={lista}>{meses.map((m, i) => {
        const carga = cargas[m]
        const pct = Math.round((carga ?? 0) * 100)
        return (
          <li key={m}><a href={`#${alvo(m)}`} className={`${m === atual ? 'agora' : ''} ${pct > 100 ? 'cheio' : ''}`} aria-current={m === mes ? 'true' : undefined} aria-label={`${nomeDoMes(m)} de ${m.slice(0, 4)}${carga === undefined ? '' : `, ${pct}% da capacidade`}`}>
            <i style={{ '--p': `${Math.min(100, pct)}%` } as React.CSSProperties} /><b>{nomeDoMes(m).slice(0, 3)}</b><small>{pct ? `${pct}%` : ''}</small>{(i === 0 || m.endsWith('-01')) && <em>{m.slice(0, 4)}</em>}
          </a></li>
        )
      })}</ol>
      <a className="fita-seta" href={`#${alvo(somarMeses(mes, 12))}`} aria-label="Um ano depois"><Icone nome="baixo" tam={14} /></a>
    </nav>
  )
}

export const Simbolo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#0b0b0b" d="M0 0h32v32H0z" /><path fill="#ff4b2b" d="M4 4h24v8H4z" /><path fill="#ffc914" d="M4 14h14v6H4z" /><path fill="#fff" d="M20 14h8v6h-8zM4 22h6v6H4z" /><path fill="#2f49ff" d="M12 22h16v6H12z" /></svg>
)
