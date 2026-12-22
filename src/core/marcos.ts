import { diaDaSemana, montarDia, somarDias, type Dia } from './datas.ts'

export type TipoMarco = 'feriado' | 'facultativo' | 'comercial'
export interface Marco { dia: Dia; nome: string; tipo: TipoMarco; vende: boolean }

/** Domingo de Páscoa no calendário gregoriano (algoritmo de Meeus, Jones e Butcher). */
export function pascoa(ano: number): Dia {
  const a = ano % 19
  const b = Math.floor(ano / 100)
  const c = ano % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const g = Math.floor((8 * b + 13) / 25)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const n = h + l - 7 * m + 114
  return montarDia(ano, Math.floor(n / 31), (n % 31) + 1)
}

/** O n-ésimo dia da semana (1 = segunda) do mês. */
export function enesimo(ano: number, mes: number, diaSemana: number, n: number): Dia {
  const primeiro = montarDia(ano, mes, 1)
  return somarDias(primeiro, ((diaSemana - diaDaSemana(primeiro) + 7) % 7) + (n - 1) * 7)
}

export function marcosDoAno(ano: number): Marco[] {
  const p = pascoa(ano)
  // Dia seguinte à quarta quinta-feira de novembro, que nem sempre é a quarta sexta.
  const blackFriday = somarDias(enesimo(ano, 11, 4, 4), 1)
  const fixo = (mes: number, dia: number, nome: string, tipo: TipoMarco) => ({ dia: montarDia(ano, mes, dia), nome, tipo })
  const lista: Omit<Marco, 'vende'>[] = [
    fixo(1, 1, 'Ano-Novo', 'feriado'),
    { dia: somarDias(p, -48), nome: 'Carnaval (segunda)', tipo: 'facultativo' },
    { dia: somarDias(p, -47), nome: 'Carnaval', tipo: 'facultativo' },
    fixo(3, 8, 'Dia da Mulher', 'comercial'),
    fixo(3, 15, 'Dia do Consumidor', 'comercial'),
    { dia: somarDias(p, -2), nome: 'Sexta-feira Santa', tipo: 'feriado' },
    { dia: p, nome: 'Páscoa', tipo: 'comercial' },
    fixo(4, 21, 'Tiradentes', 'feriado'),
    fixo(5, 1, 'Dia do Trabalho', 'feriado'),
    { dia: enesimo(ano, 5, 7, 2), nome: 'Dia das Mães', tipo: 'comercial' },
    { dia: somarDias(p, 60), nome: 'Corpus Christi', tipo: 'facultativo' },
    fixo(6, 12, 'Dia dos Namorados', 'comercial'),
    { dia: enesimo(ano, 8, 7, 2), nome: 'Dia dos Pais', tipo: 'comercial' },
    fixo(9, 7, 'Independência', 'feriado'),
    fixo(9, 15, 'Dia do Cliente', 'comercial'),
    fixo(9, 21, 'Dia da Árvore', 'comercial'),
    fixo(10, 12, 'Nossa Senhora Aparecida', 'feriado'),
    fixo(11, 2, 'Finados', 'feriado'),
    fixo(11, 15, 'Proclamação da República', 'feriado'),
    { dia: blackFriday, nome: 'Black Friday', tipo: 'comercial' },
    { dia: somarDias(blackFriday, 3), nome: 'Cyber Monday', tipo: 'comercial' },
    fixo(12, 25, 'Natal', 'feriado'),
  ]
  // Feriado nacional desde a Lei 14.759, de dezembro de 2023.
  if (ano >= 2024) lista.push(fixo(11, 20, 'Consciência Negra', 'feriado'))
  // O Natal é folga e também a maior data de venda.
  return lista.map((m) => ({ ...m, vende: m.tipo === 'comercial' || m.nome === 'Natal' })).sort((a, b) => a.dia.localeCompare(b.dia))
}

export function marcosEntre(inicio: Dia, fim: Dia): Marco[] {
  const lista: Marco[] = []
  for (let ano = Number(inicio.slice(0, 4)); ano <= Number(fim.slice(0, 4)); ano++) lista.push(...marcosDoAno(ano))
  return lista.filter((m) => m.dia >= inicio && m.dia <= fim)
}

/** Dias sem expediente. O ponto facultativo só conta se a empresa folga nele. */
export const folgasEntre = (inicio: Dia, fim: Dia, folgaNoFacultativo: boolean): Set<Dia> =>
  new Set(marcosEntre(inicio, fim).filter((m) => m.tipo === 'feriado' || (folgaNoFacultativo && m.tipo === 'facultativo')).map((m) => m.dia))
