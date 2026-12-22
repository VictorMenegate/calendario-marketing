import { somarDias, type Dia } from './datas.ts'

export interface Evento {
  uid: string
  inicio: Dia
  /** Último dia, inclusive. */
  fim: Dia
  titulo: string
  descricao?: string
  categorias?: string[]
  versao?: number
  provisorio?: boolean
}

/** Escape do tipo TEXT (RFC 5545, 3.3.11). A barra vem primeiro, para não escapar os próprios escapes. */
export const escapar = (texto: string) =>
  texto.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')

const bytes = (c: string) => { const p = c.codePointAt(0)!; return p < 0x80 ? 1 : p < 0x800 ? 2 : p < 0x10000 ? 3 : 4 }
/** Dobra em 75 octetos (não caracteres), sem partir um caractere UTF-8. O espaço da continuação conta. */
export function dobrar(linha: string): string {
  let saida = ''
  let usados = 0
  for (const c of linha) {
    const n = bytes(c)
    if (usados + n > 75) { saida += '\r\n '; usados = 1 }
    saida += c
    usados += n
  }
  return saida
}

const data = (dia: Dia) => dia.replaceAll('-', '')
export function gerarIcs(nome: string, eventos: Evento[], agora: Date): string {
  const carimbo = agora.toISOString().replace(/[-:]|\.\d+/g, '')
  const linhas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Calendario de Marketing//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${escapar(nome)}`]
  for (const e of eventos) {
    linhas.push('BEGIN:VEVENT', `UID:${e.uid}`, `DTSTAMP:${carimbo}`, `DTSTART;VALUE=DATE:${data(e.inicio)}`,
      // O fim de evento de dia inteiro é exclusivo.
      `DTEND;VALUE=DATE:${data(somarDias(e.fim, 1))}`, `SUMMARY:${escapar(e.titulo)}`)
    if (e.descricao) linhas.push(`DESCRIPTION:${escapar(e.descricao)}`)
    if (e.categorias?.length) linhas.push(`CATEGORIES:${e.categorias.map(escapar).join(',')}`)
    linhas.push(`SEQUENCE:${(e.versao ?? 1) - 1}`, `STATUS:${e.provisorio ? 'TENTATIVE' : 'CONFIRMED'}`, 'TRANSP:TRANSPARENT', 'END:VEVENT')
  }
  linhas.push('END:VCALENDAR')
  return linhas.map((l) => `${dobrar(l)}\r\n`).join('')
}
