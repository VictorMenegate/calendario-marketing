import { describe, expect, test } from 'vitest'
import { capacidade, carga, planejarAlivio, type CandidataAlivio } from '../src/core/capacidade.ts'
import { diasDaSemana, intervalo, semanaDe, somarDias } from '../src/core/datas.ts'
import { montarFaixas } from '../src/core/faixas.ts'
import { folgasEntre } from '../src/core/marcos.ts'
import { pontuar, porPrioridade } from '../src/core/prioridade.ts'
import { horas, montarRelatorio, textoDoRelatorio } from '../src/core/relatorio.ts'
import { diaNaSemana, rolar } from '../src/core/rolagem.ts'
import type { Tarefa } from '../src/core/tipos.ts'

const tarefa = (p: Partial<Tarefa>): Tarefa => ({ id: 1, titulo: 'T', tipo: 'arte', canal: 'site', pessoaId: 1, campanhaId: null, dia: '2026-12-15', prazo: null, minutos: 60, impacto: 3, situacao: 'a_fazer', fixa: false, nota: '', feitaEm: null, versao: 1, rolagens: 0, ...p })
const natal = folgasEntre('2026-12-01', '2027-01-31', false)

describe('rolagem', () => {
  test('um passo por semana perdida, com a semana 53 no caminho', () => {
    const passos = rolar(tarefa({ dia: '2026-12-15' }), '2027-W01', natal)
    expect(passos.map((p) => [p.deSemana, p.paraSemana, p.paraDia])).toEqual([
      ['2026-W51', '2026-W52', '2026-12-22'], ['2026-W52', '2026-W53', '2026-12-29'], ['2026-W53', '2027-W01', '2027-01-05'],
    ])
    expect(passos[1]!.deDia).toBe('2026-12-22')
  })
  test('rodar de novo a partir do resultado não faz nada', () => {
    const t = tarefa({ dia: '2026-12-15' })
    const fim = rolar(t, '2027-W01', natal).at(-1)!.paraDia
    expect(rolar({ ...t, dia: fim }, '2027-W01', natal)).toEqual([])
  })
  test('semana a semana ou tudo de uma vez dá no mesmo, sem feriado', () => {
    let t = tarefa({ dia: '2027-02-10' })
    const deUmaVez = rolar(t, '2027-W10', new Set())
    const aosPoucos = []
    for (const s of ['2027-W07', '2027-W08', '2027-W09', '2027-W10']) {
      const p = rolar(t, s, new Set())
      aosPoucos.push(...p)
      t = { ...t, dia: p[0]!.paraDia }
    }
    expect(aosPoucos).toEqual(deUmaVez)
  })
  test('não rola feita, cancelada, fixa, da semana atual nem futura', () => {
    for (const p of [{ situacao: 'feita' }, { situacao: 'cancelada' }, { fixa: true }, { dia: '2026-12-22' }, { dia: '2027-02-01' }] as Partial<Tarefa>[]) expect(rolar(tarefa(p), '2026-W52', natal)).toEqual([])
    expect(rolar(tarefa({ situacao: 'fazendo' }), '2026-W52', natal)).toHaveLength(1)
  })
  test('feriado empurra para o próximo dia útil ou, sem ele, para o último antes', () => {
    expect(diaNaSemana('2026-12-18', '2026-W52', natal)).toBe('2026-12-24') // sexta cai no Natal
    expect(diaNaSemana('2026-04-14', '2026-W17', folgasEntre('2026-04-01', '2026-04-30', false))).toBe('2026-04-22') // Tiradentes numa terça
    expect(diaNaSemana('2026-12-18', '2026-W52', new Set(intervalo('2026-12-21', '2026-12-25')))).toBe('2026-12-25') // semana inteira parada
  })
  test('o feriado no caminho não muda o dia da semana para sempre', () => {
    const passos = rolar(tarefa({ dia: '2026-12-18' }), '2027-W02', natal)
    expect(passos.map((p) => p.paraDia)).toEqual(['2026-12-24', '2026-12-31', '2027-01-08', '2027-01-15'])
  })
  test('tarefa de sábado continua no sábado', () => expect(diaNaSemana('2026-12-12', '2026-W51', natal)).toBe('2026-12-19'))
})

describe('capacidade', () => {
  const semana = diasDaSemana('2026-W52')
  test('feriado e ausência descontam a parte do dia', () => {
    expect(capacidade(1200, semana, new Set(), [])).toBe(1200)
    expect(capacidade(1200, semana, natal, [])).toBe(960)
    expect(capacidade(1200, semana, natal, [{ inicio: '2026-12-24', fim: '2027-01-02' }])).toBe(720) // Natal e ausência no mesmo dia contam uma vez
    expect(capacidade(1200, semana, natal, [{ inicio: '2026-12-01', fim: '2027-01-02' }])).toBe(0)
  })
  test('ausência no fim de semana não desconta', () => expect(capacidade(1200, semana, new Set(), [{ inicio: '2026-12-26', fim: '2026-12-27' }])).toBe(1200))
  test('feita ocupa, cancelada não', () => expect(carga([{ minutos: 60, situacao: 'feita' }, { minutos: 30, situacao: 'cancelada' }, { minutos: 15, situacao: 'a_fazer' }])).toBe(75))
})

describe('alívio', () => {
  const c = (id: number, minutos: number, pontos: number, extra: Partial<CandidataAlivio> = {}): CandidataAlivio => ({ id, minutos, pontos, situacao: 'a_fazer', fixa: false, ...extra })
  const folgada = [{ semana: '2027-W01', carga: 0, capacidade: 6000 }]
  test('dentro do limite não mexe em nada', () => expect(planejarAlivio([c(1, 60, 10)], 60, folgada)).toEqual([]))
  test('sai a de menos pontos', () => expect(planejarAlivio([c(1, 60, 50), c(2, 60, 10), c(3, 60, 30)], 120, folgada).map((a) => a.id)).toEqual([2]))
  test('devolve a que saiu à toa', () => {
    // A 1 sai primeiro e não basta; a 2 sozinha resolve, então a 1 volta.
    expect(planejarAlivio([c(1, 30, 10), c(2, 120, 20), c(3, 60, 90)], 100, folgada).map((a) => a.id)).toEqual([2])
  })
  test('não tira fixa, feita nem em andamento, mesmo sem conseguir caber', () => {
    expect(planejarAlivio([c(1, 60, 1, { fixa: true }), c(2, 60, 2, { situacao: 'feita' }), c(3, 60, 3, { situacao: 'fazendo' }), c(4, 60, 90)], 60, folgada).map((a) => a.id)).toEqual([4])
  })
  test('respeita o prazo na escolha e no destino', () => {
    const proximas = [{ semana: '2027-W01', carga: 100, capacidade: 100 }, { semana: '2027-W02', carga: 0, capacidade: 100 }]
    expect(planejarAlivio([c(1, 60, 1, { ate: '2026-W53' }), c(2, 60, 90)], 60, proximas).map((a) => a.id)).toEqual([2])
    // A vaga está na semana 2, mas o prazo só permite a 1: vai para lá mesmo cheia, com o aviso.
    expect(planejarAlivio([c(1, 60, 1, { ate: '2027-W01' })], 0, proximas)).toEqual([{ id: 1, semana: '2027-W01', cabe: false }])
  })
  test('vai para a primeira semana com vaga e desconta a vaga usada', () => {
    const r = planejarAlivio([c(1, 60, 10), c(2, 60, 20)], 0, [
      { semana: 'A', carga: 100, capacidade: 100 }, { semana: 'B', carga: 40, capacidade: 100 }, { semana: 'C', carga: 0, capacidade: 60 },
    ])
    expect(r).toEqual([{ id: 2, semana: 'B', cabe: true }, { id: 1, semana: 'C', cabe: true }])
  })
  test('sem vaga em lugar nenhum, vai para a seguinte e avisa', () => expect(planejarAlivio([c(1, 60, 10)], 0, [{ semana: 'A', carga: 9, capacidade: 9 }])).toEqual([{ id: 1, semana: 'A', cabe: false }]))
  test('em casos sorteados cabe sempre que é possível e nenhuma saída sobra', () => {
    let x = 7
    const n = (m: number) => { x = (x * 48271) % 2147483647; return x % m }
    for (let k = 0; k < 400; k++) {
      const lista = Array.from({ length: 1 + n(9) }, (_, i) => c(i + 1, 15 * (1 + n(12)), n(100), { fixa: n(5) === 0 }))
      const limite = n(600)
      const fora = new Set(planejarAlivio(lista, limite, folgada).map((a) => a.id))
      const resto = carga(lista.filter((t) => !fora.has(t.id)))
      const presas = carga(lista.filter((t) => t.fixa))
      expect(resto <= limite || resto === presas).toBe(true)
      for (const t of lista) if (fora.has(t.id)) { expect(t.fixa).toBe(false); expect(resto + t.minutos).toBeGreaterThan(limite) }
    }
  })
})

describe('prioridade', () => {
  const base = { impacto: 3, dia: '2026-12-22', prazo: null, rolagens: 0 }
  test('vai de 8 a 100', () => {
    expect(pontuar({ ...base, impacto: 5, rolagens: 9 }, 3, '2026-12-22').total).toBe(100)
    expect(pontuar({ ...base, impacto: 1 }, 0, '2026-01-01').total).toBe(8)
  })
  test('as parcelas somam o total', () => {
    const { total, ...p } = pontuar({ ...base, rolagens: 1 }, 2, '2026-12-20')
    expect(p).toEqual({ impacto: 24, campanha: 10, urgencia: 26, rolagem: 5 })
    expect(total).toBe(65)
  })
  test('o prazo manda na urgência, e atraso não passa do teto', () => {
    expect(pontuar({ ...base, prazo: '2026-12-30' }, 0, '2026-12-22').urgencia).toBe(14)
    expect(pontuar({ ...base, prazo: '2026-12-01' }, 0, '2026-12-22').urgencia).toBe(30)
  })
  test('empate vai para o dia mais cedo e depois a mais antiga', () => {
    const pontos = pontuar(base, 0, '2026-12-01')
    const l = [{ id: 3, dia: 'b', pontos }, { id: 2, dia: 'b', pontos }, { id: 9, dia: 'a', pontos }]
    expect(l.sort(porPrioridade).map((t) => t.id)).toEqual([9, 2, 3])
  })
})

describe('faixas', () => {
  const semanas = [diasDaSemana('2026-W51'), diasDaSemana('2026-W52')]
  const f = (id: number, inicio: string, fim: string) => ({ id, inicio, fim })
  test('corta na virada da semana e fecha a trilha que ficou vazia', () => {
    const [a, b] = montarFaixas([f(1, '2026-12-14', '2026-12-15'), f(2, '2026-12-15', '2026-12-23')], semanas)
    expect(a!.map((t) => [t.item.id, t.trilha, t.de, t.ate, t.comeca, t.termina])).toEqual([[1, 0, 0, 1, true, true], [2, 1, 1, 6, true, false]])
    expect(b!.map((t) => [t.item.id, t.trilha, t.de, t.ate, t.comeca, t.termina])).toEqual([[2, 0, 0, 2, false, true]])
  })
  test('reaproveita a trilha no dia seguinte, nunca no mesmo dia', () => {
    const t = montarFaixas([f(1, '2026-12-14', '2026-12-15'), f(2, '2026-12-16', '2026-12-17'), f(3, '2026-12-17', '2026-12-18')], semanas)[0]!
    expect(Object.fromEntries(t.map((x) => [x.item.id, x.trilha]))).toEqual({ 1: 0, 2: 0, 3: 1 })
  })
  test('a ordem entre duas campanhas não se inverte de uma semana para outra', () => {
    const [a, b] = montarFaixas([f(1, '2026-12-14', '2026-12-15'), f(2, '2026-12-15', '2026-12-27'), f(3, '2026-12-16', '2026-12-27')], semanas)
    // A 3 ocupa a trilha que a 1 liberou, acima da 2, e continua acima dela na semana seguinte.
    expect([a, b].map((s) => s!.filter((t) => t.item.id !== 1).map((t) => t.item.id))).toEqual([[3, 2], [3, 2]])
  })
  test('ignora o que está fora e corta o que atravessa', () => {
    const r = montarFaixas([f(1, '2026-01-01', '2026-01-02'), f(2, '2026-01-01', '2027-12-31')], semanas)
    expect(r.map((s) => s.length)).toEqual([1, 1])
    expect(r[0]![0]).toMatchObject({ de: 0, ate: 6, comeca: false, termina: false })
  })
  test('nunca sobrepõe na mesma trilha', () => {
    const itens = Array.from({ length: 30 }, (_, i) => f(i + 1, somarDias('2026-12-10', (i * 7) % 17), somarDias('2026-12-10', ((i * 7) % 17) + (i % 6))))
    for (const semana of montarFaixas(itens, semanas)) {
      const usados = semana.flatMap((t) => intervalo(somarDias('2026-01-01', t.de), somarDias('2026-01-01', t.ate)).map((d) => `${t.trilha}:${d}`))
      expect(new Set(usados).size).toBe(usados.length)
    }
  })
})

describe('relatório', () => {
  const s = '2026-W51'
  test('conta o que rolou para fora da semana', () => {
    const r = montarRelatorio(s, '2026-W52', [tarefa({ id: 1, situacao: 'feita', minutos: 90 }), tarefa({ id: 2, fixa: true }), tarefa({ id: 3, situacao: 'cancelada' })], [tarefa({ id: 4, dia: '2026-12-22', situacao: 'feita' })])
    expect(r.conta).toEqual({ feita: 1, perdida: 1, rolou: 1, aberta: 0 })
    expect(r.aproveitamento).toBeCloseTo(1 / 3)
    expect([r.minutosPlanejados, r.minutosFeitos]).toEqual([210, 90])
  })
  test('quem rolou e voltou para a mesma semana conta uma vez', () => {
    const t = tarefa({ id: 1, situacao: 'feita' })
    expect(montarRelatorio(s, s, [t], [t]).itens).toHaveLength(1)
  })
  test('na semana atual, aberto ainda não é perdido; semana vazia não tem percentual', () => {
    expect(montarRelatorio(s, s, [tarefa({ fixa: true })], []).conta.aberta).toBe(1)
    expect(montarRelatorio(s, s, [], []).aproveitamento).toBeNull()
  })
  test('texto para colar', () => {
    const r = montarRelatorio(s, '2026-W52', [tarefa({ titulo: 'Arte', situacao: 'feita', minutos: 90 })], [tarefa({ id: 2, titulo: 'Vídeo', pessoaId: null })])
    expect(textoDoRelatorio(r, (id) => (id ? 'Ana' : 'sem responsável'))).toBe('Semana 51 (14/12 a 20/12)\n1 de 2 feitas, 1h30 de 2h30\n\nFeitas:\n- Arte (Ana)\n\nRolaram:\n- Vídeo (sem responsável)')
  })
  test('horas', () => expect([horas(0), horas(60), horas(65)]).toEqual(['0h', '1h', '1h05']))
  test('semana usada nos exemplos', () => expect(semanaDe('2026-12-15')).toBe(s))
})
