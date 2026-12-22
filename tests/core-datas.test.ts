import { describe, expect, test } from 'vitest'
import { diaDoInstante, diasDaSemana, diaValido, distancia, gradeDoMes, intervalo, segundaDe, semanaDe, semanaValida, somarDias, somarMeses, somarSemanas } from '../src/core/datas.ts'
import { enesimo, folgasEntre, marcosDoAno, marcosEntre, pascoa } from '../src/core/marcos.ts'

describe('semana ISO', () => {
  test.each([
    ['2026-01-01', '2026-W01'], ['2027-01-01', '2026-W53'], ['2027-01-04', '2027-W01'], ['2024-12-30', '2025-W01'],
    ['2023-01-01', '2022-W52'], ['2021-01-03', '2020-W53'], ['2020-12-31', '2020-W53'], ['2028-02-29', '2028-W09'],
  ])('%s fica em %s', (dia, semana) => expect(semanaDe(dia)).toBe(semana))

  test('segunda e semana são inversas em 40 anos', () => {
    let dia = '2000-01-03'
    for (let i = 0; i < 40 * 53; i++, dia = somarDias(dia, 7)) {
      expect(segundaDe(semanaDe(dia))).toBe(dia)
      expect(semanaDe(somarDias(dia, 6))).toBe(semanaDe(dia))
    }
  })
  test('só aceita a semana 53 em ano que a tem', () => {
    expect(semanaValida('2026-W53')).toBe(true)
    expect(semanaValida('2025-W53')).toBe(false)
    expect(semanaValida('2025-W00')).toBe(false)
    expect(semanaValida('2025-W5')).toBe(false)
  })
  test('soma atravessa o ano', () => {
    expect(somarSemanas('2026-W53', 1)).toBe('2027-W01')
    expect(somarSemanas('2027-W01', -1)).toBe('2026-W53')
    expect(diasDaSemana('2026-W53')).toEqual(intervalo('2026-12-28', '2027-01-03'))
  })
})

describe('dias e meses', () => {
  test('recusa data que não existe', () => {
    expect(diaValido('2027-02-29')).toBe(false)
    expect(diaValido('2028-02-29')).toBe(true)
    expect(diaValido('2027-13-01')).toBe(false)
    expect(diaValido('2027-1-1')).toBe(false)
  })
  test('distância tem sinal e intervalo invertido é vazio', () => {
    expect(distancia('2027-03-01', '2027-02-27')).toBe(-2)
    expect(intervalo('2027-03-01', '2027-02-27')).toEqual([])
  })
  test('soma de meses atravessa o ano nos dois sentidos', () => {
    expect(somarMeses('2026-12', 1)).toBe('2027-01')
    expect(somarMeses('2026-01', -1)).toBe('2025-12')
    expect(somarMeses('2026-05', -17)).toBe('2024-12')
  })
  test('a grade tem de quatro a seis semanas e cobre o mês', () => {
    expect(gradeDoMes('2027-02')).toHaveLength(4) // começa na segunda e tem 28 dias
    expect(gradeDoMes('2026-08')).toHaveLength(6)
    const dias = gradeDoMes('2026-12').flatMap((g) => g.dias)
    expect(dias[0]).toBe('2026-11-30')
    expect(dias.at(-1)).toBe('2027-01-03')
  })
  test('o dia é o do fuso da equipe, não o do UTC', () => {
    expect(diaDoInstante(new Date('2027-01-01T02:59:00Z'))).toBe('2026-12-31')
    expect(diaDoInstante(new Date('2027-01-01T03:00:00Z'))).toBe('2027-01-01')
    expect(diaDoInstante(new Date('2027-01-01T02:59:00Z'), 'UTC')).toBe('2027-01-01')
  })
})

describe('Páscoa e datas móveis', () => {
  test.each([[1961, '1961-04-02'], [2000, '2000-04-23'], [2008, '2008-03-23'], [2019, '2019-04-21'], [2024, '2024-03-31'], [2025, '2025-04-20'], [2026, '2026-04-05'], [2027, '2027-03-28'], [2038, '2038-04-25']])('%i', (ano, dia) => expect(pascoa(ano)).toBe(dia))
  test('cai sempre num domingo entre 22/03 e 25/04', () => {
    for (let ano = 1900; ano <= 2200; ano++) {
      const p = pascoa(ano)
      expect(distancia(segundaDe(semanaDe(p)), p)).toBe(6)
      expect(p.slice(5) >= '03-22' && p.slice(5) <= '04-25').toBe(true)
    }
  })
  const dia = (ano: number, nome: string) => marcosDoAno(ano).find((m) => m.nome === nome)?.dia
  test('datas que derivam da Páscoa', () => {
    expect(dia(2026, 'Carnaval')).toBe('2026-02-17')
    expect(dia(2026, 'Sexta-feira Santa')).toBe('2026-04-03')
    expect(dia(2026, 'Corpus Christi')).toBe('2026-06-04')
  })
  test('Black Friday segue a quarta quinta, não a quarta sexta', () => {
    expect(dia(2024, 'Black Friday')).toBe('2024-11-29') // novembro começou numa sexta: a quarta sexta seria dia 22
    expect(enesimo(2024, 11, 5, 4)).toBe('2024-11-22')
    expect(dia(2026, 'Black Friday')).toBe('2026-11-27')
    expect(dia(2025, 'Cyber Monday')).toBe('2025-12-01')
  })
  test('Mães e Pais no segundo domingo', () => {
    expect(dia(2026, 'Dia das Mães')).toBe('2026-05-10')
    expect(dia(2022, 'Dia das Mães')).toBe('2022-05-08') // o mês começou num domingo
    expect(dia(2026, 'Dia dos Pais')).toBe('2026-08-09')
  })
  test('Consciência Negra só é feriado nacional desde 2024', () => {
    expect(dia(2023, 'Consciência Negra')).toBeUndefined()
    expect(dia(2024, 'Consciência Negra')).toBe('2024-11-20')
  })
  test('intervalo que atravessa o ano', () => {
    expect(marcosEntre('2026-12-20', '2027-01-05').map((m) => m.nome)).toEqual(['Natal', 'Ano-Novo'])
  })
  test('ponto facultativo só é folga se a empresa quiser, e data comercial nunca é', () => {
    expect([...folgasEntre('2026-02-01', '2026-03-31', false)]).toEqual([])
    expect([...folgasEntre('2026-02-01', '2026-03-31', true)]).toEqual(['2026-02-16', '2026-02-17'])
  })
})
