import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'

export type Tom = 'bom' | 'aviso' | 'ruim'

const TRACOS = {
  esquerda: 'M14 4 6 12l8 8', direita: 'm10 4 8 8-8 8', cima: 'm4 15 8-8 8 8', baixo: 'm4 9 8 8 8-8', mais: 'M12 3v18M3 12h18', fechar: 'm5 5 14 14M19 5 5 19',
  feito: 'm4 13 5 5L20 6', rolou: 'M20 12a8 8 0 1 1-2.6-5.9M20 2v5h-5', baixar: 'M12 3v12m-6-5 6 6 6-6M4 21h16', copiar: 'M8 8V3h13v13h-5M3 8h13v13H3z', seguir: 'M3 12h17m-7-7 7 7-7 7',
} as const
export const Icone = ({ nome, tam = 16 }: { nome: keyof typeof TRACOS; tam?: number }) => (
  <svg className="icone" width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d={TRACOS[nome]} /></svg>
)

export const Topo = (p: { titulo: ReactNode; sub?: ReactNode; children?: ReactNode }) => (
  <header className="topo"><h1>{p.titulo}</h1>{p.sub && <p>{p.sub}</p>}<div className="acoes">{p.children}</div></header>
)
export function Botao({ tipo = 'comum', className = '', ...r }: ButtonHTMLAttributes<HTMLButtonElement> & { tipo?: 'comum' | 'primario' | 'perigo' | 'icone' }) {
  return <button type="button" {...r} className={`btn btn-${tipo} ${className}`} />
}
export const Vazio = (p: { children: ReactNode }) => <div className="vazio">{p.children}</div>
export function Estado(p: { carregando: boolean; erro?: string; children: ReactNode }) {
  if (p.erro) return <div className="erro" role="alert">{p.erro}</div>
  if (p.carregando) return <div className="carregando" role="status" aria-label="Carregando"><i /><i /><i /><i /><i /></div>
  return <>{p.children}</>
}
export function Campo(p: { rotulo: string; largo?: boolean; children: (id: string) => ReactNode }) {
  const id = useId()
  return <div className={`campo ${p.largo ? 'largo' : ''}`}><label htmlFor={id}>{p.rotulo}</label>{p.children(id)}</div>
}
export const Abas = <T extends string>(p: { itens: { id: T; rotulo: string; conta?: number }[]; atual: T; aoTrocar: (id: T) => void }) => (
  <div className="abas" role="tablist">{p.itens.map((i) => (
    <button type="button" role="tab" aria-selected={i.id === p.atual} key={i.id} onClick={() => p.aoTrocar(i.id)}>{i.rotulo}{i.conta !== undefined && <b>{i.conta}</b>}</button>
  ))}</div>
)
/** Folha presa à direita: o calendário continua à vista. `cor` pinta a cabeça com a cor da campanha. */
export function Dialogo(p: { rotulo: string; titulo?: ReactNode; destaque?: ReactNode; cor?: string; aoFechar: () => void; children: ReactNode; pe?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (!ref.current!.open) ref.current!.showModal() }, [])
  return (
    <dialog ref={ref} aria-label={p.rotulo} onCancel={(e) => { e.preventDefault(); p.aoFechar() }} onMouseDown={(e) => { if (e.target === ref.current) p.aoFechar() }}>
      <div className="folha">
        <header className={p.cor ?? ''}>{p.destaque !== undefined && <strong>{p.destaque}</strong>}<h2>{p.titulo ?? p.rotulo}</h2><Botao tipo="icone" aria-label="Fechar" onClick={p.aoFechar}><Icone nome="fechar" /></Botao></header>
        <div className="folha-corpo">{p.children}</div>
        {p.pe && <footer>{p.pe}</footer>}
      </div>
    </dialog>
  )
}

type Aviso = { id: number; texto: string; tom: Tom }
let publicar: ((a: Aviso) => void) | undefined
let seq = 0
export const avisar = (texto: string, tom: Tom = 'bom') => publicar?.({ id: ++seq, texto, tom })
/** Roda a ação e mostra o erro da API na tela. Devolve se deu certo. */
export async function tentar(fn: () => Promise<unknown>, ok?: string) {
  try { await fn(); if (ok) avisar(ok); return true } catch (e) { avisar((e as Error).message, 'ruim'); return false }
}
export function Avisos() {
  const [lista, setLista] = useState<Aviso[]>([])
  useEffect(() => {
    publicar = (a) => { setLista((l) => [...l.slice(-3), a]); setTimeout(() => setLista((l) => l.filter((x) => x.id !== a.id)), 4500) }
    return () => { publicar = undefined }
  }, [])
  const caixa = useRef<HTMLDivElement>(null)
  // Um diálogo modal cobre o resto da página: reabrir como popover põe o aviso por cima dele.
  useEffect(() => {
    const c = caixa.current!
    if (c.matches(':popover-open')) c.hidePopover()
    if (lista.length) c.showPopover()
  }, [lista])
  return <div ref={caixa} popover="manual" className="avisos" aria-live="polite">{lista.map((a) => <div key={a.id} className={`aviso aviso-${a.tom}`}>{a.texto}</div>)}</div>
}
