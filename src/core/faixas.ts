import type { Dia } from './datas.ts'

export interface Trecho<T> { item: T; trilha: number; de: number; ate: number; comeca: boolean; termina: boolean }

/**
 * Distribui períodos em trilhas sem sobreposição e corta por semana. A ordem é decidida para o mês
 * todo, então duas campanhas nunca trocam de lugar entre si; dentro da semana as trilhas vazias somem.
 */
export function montarFaixas<T extends { id: number; inicio: Dia; fim: Dia }>(itens: T[], semanas: Dia[][]): Trecho<T>[][] {
  const primeiro = semanas[0]?.[0]
  const ultimo = semanas.at(-1)?.at(-1)
  if (!primeiro || !ultimo) return []
  const fimDaTrilha: Dia[] = []
  const trilhas = itens
    .filter((i) => i.inicio <= ultimo && i.fim >= primeiro)
    .sort((a, b) => a.inicio.localeCompare(b.inicio) || b.fim.localeCompare(a.fim) || a.id - b.id)
    .map((item) => {
      const livre = fimDaTrilha.findIndex((f) => f < item.inicio)
      const trilha = livre < 0 ? fimDaTrilha.length : livre
      fimDaTrilha[trilha] = item.fim
      return { item, trilha }
    })
  return semanas.map((dias) => trilhas
    .filter(({ item }) => item.inicio <= dias.at(-1)! && item.fim >= dias[0]!)
    .map(({ item, trilha }) => {
      const de = Math.max(0, dias.findIndex((d) => d >= item.inicio))
      const ate = dias.findLastIndex((d) => d <= item.fim)
      return { item, trilha, de, ate, comeca: item.inicio === dias[de], termina: item.fim === dias[ate] }
    })
    .sort((a, b) => a.trilha - b.trilha)
    .reduce<Trecho<T>[]>((postos, t) => {
      let trilha = 0
      while (postos.some((p) => p.trilha === trilha && p.ate >= t.de && p.de <= t.ate)) trilha++
      return [...postos, { ...t, trilha }]
    }, []))
}
