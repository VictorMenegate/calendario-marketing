import { describe, expect, test } from 'vitest'
import { dobrar, escapar, gerarIcs } from '../src/core/ics.ts'

const octetos = (t: string) => new TextEncoder().encode(t).length
const desdobrar = (t: string) => t.replace(/\r\n /g, '')

describe('escape', () => {
  test('barra, ponto e vírgula, vírgula e quebra', () => expect(escapar('a\\b;c,d\ne')).toBe('a\\\\b\\;c\\,d\\ne'))
  test('quebra do Windows vira uma só, e barra seguida de n não vira quebra', () => {
    expect(escapar('a\r\nb')).toBe('a\\nb')
    expect(escapar('a\\nb')).toBe('a\\\\nb')
  })
  test('tira caractere de controle, que injetaria linha ou quebraria o leitor', () => expect(escapar('a\u0000\u0007b')).toBe('ab'))
  test('dois-pontos e aspas ficam', () => expect(escapar('10:30 "já"')).toBe('10:30 "já"'))
})

describe('dobra', () => {
  test('75 octetos cabem, 76 dobram', () => {
    expect(dobrar('x'.repeat(75))).toBe('x'.repeat(75))
    expect(dobrar('x'.repeat(76))).toBe(`${'x'.repeat(75)}\r\n x`)
  })
  test('conta octetos e não parte acento nem símbolo de quatro bytes', () => {
    for (const texto of ['ç'.repeat(200), `x${'ã'.repeat(200)}`, `xx${'𝄞'.repeat(90)}`, '✓'.repeat(100)]) {
      const linhas = dobrar(texto).split('\r\n')
      for (const l of linhas) expect(octetos(l)).toBeLessThanOrEqual(75)
      expect(linhas.slice(1).every((l) => l.startsWith(' '))).toBe(true)
      expect(desdobrar(dobrar(texto))).toBe(texto)
      expect(dobrar(texto)).not.toContain('\ufffd')
    }
  })
  test('espaço original na dobra é preservado', () => {
    const t = `${'x'.repeat(75)} y`
    expect(desdobrar(dobrar(t))).toBe(t)
  })
})

describe('arquivo', () => {
  const ics = gerarIcs('Marketing', [{ uid: 'a@example.com', inicio: '2026-12-31', fim: '2026-12-31', titulo: 'Fecha; ano, já', categorias: ['A,B', 'C'], versao: 3, provisorio: true }], new Date('2026-12-22T21:00:05.123Z'))
  test('toda linha termina em CRLF', () => {
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/)
  })
  test('dia inteiro, com fim exclusivo que atravessa o ano', () => {
    expect(ics).toContain('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\n')
  })
  test('carimbo em UTC, sequência e situação', () => {
    expect(ics).toContain('DTSTAMP:20261222T210005Z\r\n')
    expect(ics).toContain('SEQUENCE:2\r\nSTATUS:TENTATIVE\r\n')
  })
  test('a vírgula que separa categorias não é escapada', () => expect(ics).toContain('CATEGORIES:A\\,B,C\r\n'))
  test('sem eventos continua válido', () => expect(gerarIcs('x', [], new Date(0)).split('\r\n').filter((l) => /^(BEGIN|END)/.test(l))).toEqual(['BEGIN:VCALENDAR', 'END:VCALENDAR']))
})
