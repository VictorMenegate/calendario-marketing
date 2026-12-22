import { useState, type DragEvent, type KeyboardEvent } from 'react'
import { aberta, type Tarefa } from '../core/tipos.ts'
import { diaCurto, diaLongo, mover, useAoVivo, useBase } from './comum.tsx'

/** `pessoaId` só existe no quadro da semana; no mês, arrastar não troca o responsável. */
export interface Alvo { dia: string; pessoaId?: number | null }
const igual = (a: Alvo, b: Alvo) => a.dia === b.dia && a.pessoaId === b.pessoaId

/**
 * Remarcar com o mouse ou pelo teclado: Espaço pega, setas escolhem, Enter ou Espaço solta, Esc desiste.
 * `passo` diz para onde cada seta leva; null quando não há para onde ir.
 */
export function useArraste(passo: (de: Alvo, tecla: string) => Alvo | null) {
  const { base } = useBase()
  const [preso, setPreso] = useState<{ t: Tarefa; origem: Alvo; alvo: Alvo; teclado: boolean } | null>(null)
  const { falar, regiao } = useAoVivo()
  const nome = (a: Alvo) => diaLongo(a.dia) + (a.pessoaId === undefined ? '' : `, ${base.pessoas.find((p) => p.id === a.pessoaId)?.nome ?? 'sem responsável'}`)

  const soltar = async (t: Tarefa, origem: Alvo, alvo: Alvo, teclado: boolean) => {
    setPreso(null)
    if (igual(origem, alvo)) return
    await mover([{ id: t.id, versao: t.versao, ...alvo }], `${t.titulo}: ${diaCurto(alvo.dia)}`)
    if (teclado) setTimeout(() => (document.querySelector<HTMLElement>(`[data-tarefa="${t.id}"]`) ?? document.querySelector<HTMLElement>(`[data-dia="${alvo.dia}"] button`))?.focus())
  }

  const item = (t: Tarefa, origem: Alvo) => ({
    'data-tarefa': t.id,
    draggable: aberta(t),
    'aria-keyshortcuts': aberta(t) ? 'Space' : undefined,
    'aria-pressed': preso?.teclado && preso.t.id === t.id ? true : undefined,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', t.titulo)
      // Mudar o DOM dentro do próprio dragstart faz o Chrome cancelar o arraste.
      setTimeout(() => setPreso({ t, origem, alvo: origem, teclado: false }))
    },
    onDragEnd: () => setPreso(null),
    onBlur: () => { if (preso?.teclado) setPreso(null) },
    // O navegador transforma o Espaço em clique ao soltar a tecla.
    onKeyUp: (e: KeyboardEvent) => { if (e.key === ' ') e.preventDefault() },
    onKeyDown: (e: KeyboardEvent) => {
      if (!preso?.teclado) {
        if (e.key !== ' ') return
        e.preventDefault()
        if (!aberta(t)) return
        setPreso({ t, origem, alvo: origem, teclado: true })
        falar(`${t.titulo} na mão, em ${nome(origem)}. Setas escolhem o dia, Enter solta, Esc desiste.`)
        return
      }
      if (e.key === 'Tab') return
      e.preventDefault()
      if (e.key === 'Escape') { setPreso(null); falar('Desistiu') }
      else if (e.key === 'Enter' || e.key === ' ') void soltar(t, preso.origem, preso.alvo, true)
      else {
        const alvo = passo(preso.alvo, e.key)
        if (alvo) { setPreso({ ...preso, alvo }); falar(nome(alvo)) }
      }
    },
  })
  const celula = (alvo: Alvo) => ({
    onDragOver: (e: DragEvent) => {
      if (!preso || preso.teclado) return
      e.preventDefault()
      if (!igual(preso.alvo, alvo)) setPreso({ ...preso, alvo })
    },
    onDrop: (e: DragEvent) => {
      if (!preso || preso.teclado) return
      e.preventDefault()
      void soltar(preso.t, preso.origem, alvo, false)
    },
  })
  const classe = (alvo: Alvo) => (preso && igual(preso.alvo, alvo) ? 'alvo' : '')
  const guia = preso?.teclado ? <div className="guia"><b>{preso.t.titulo}</b><span>{nome(preso.alvo)}</span><kbd>Enter</kbd> solta <kbd>Esc</kbd> desiste</div> : null
  return { preso, item, celula, classe, sobras: <>{regiao}{guia}</> }
}
