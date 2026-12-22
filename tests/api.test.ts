import { beforeEach, describe, expect, test } from 'vitest'
import { createApp } from '../src/server/app.ts'
import { abrirNode } from '../src/server/db-node.ts'
import type { Db } from '../src/server/db.ts'
import { criarTabelas, semear } from '../src/server/schema.ts'

let db: Db
let agora: Date
let app: ReturnType<typeof createApp>
beforeEach(() => {
  db = abrirNode()
  criarTabelas(db)
  agora = new Date('2026-12-15T15:00:00Z') // terça, semana 51
  app = createApp(db, () => agora)
})
async function pedir<T = any>(metodo: string, url: string, corpo?: unknown): Promise<{ status: number; corpo: T }> {
  const r = await app.request(url, { method: metodo, ...(corpo === undefined ? {} : { body: JSON.stringify(corpo), headers: { 'content-type': 'application/json' } }) })
  return { status: r.status, corpo: (r.status === 204 ? null : await r.json()) as T }
}
const nova = { titulo: 'Arte', tipo: 'arte', canal: 'site', pessoaId: null as number | null, campanhaId: null as number | null, dia: '2026-12-16', prazo: null, minutos: 120, impacto: 3, fixa: false, nota: '' }
const criar = async (p: Partial<typeof nova> = {}) => (await pedir('POST', '/api/tarefas', { ...nova, ...p })).corpo.tarefa
const pessoa = async (nome = 'Ana', minutosSemana = 600) => (await pedir('POST', '/api/pessoas', { nome, papel: '', minutosSemana, ativa: true })).corpo.id as number
const camp = { nome: 'Verão', objetivo: '', inicio: '2026-12-14', fim: '2026-12-20', peso: 3, cor: 'mar' }

describe('virada da semana', () => {
  test('rola no primeiro acesso, uma vez por semana perdida, e repetir não muda nada', async () => {
    const t = await criar()
    agora = new Date('2027-01-05T15:00:00Z') // três semanas depois, passando pela semana 53
    const lida = (await pedir('GET', `/api/tarefas/${t.id}`)).corpo
    expect(lida).toMatchObject({ dia: '2027-01-06', rolagens: 3 })
    expect(lida.historico.map((h: { deSemana: string }) => h.deSemana)).toEqual(['2026-W51', '2026-W52', '2026-W53'])
    await pedir('GET', '/api/base')
    expect((await pedir('GET', `/api/tarefas/${t.id}`)).corpo).toEqual(lida)
    expect(db.get('SELECT count(*) AS n FROM tarefa')).toEqual({ n: 1 })
  })
  test('o domingo à noite em São Paulo ainda é a semana velha', async () => {
    const t = await criar()
    agora = new Date('2026-12-21T02:30:00Z')
    expect((await pedir('GET', `/api/tarefas/${t.id}`)).corpo.rolagens).toBe(0)
    agora = new Date('2026-12-21T03:00:00Z')
    expect((await pedir('GET', `/api/tarefas/${t.id}`)).corpo.rolagens).toBe(1)
  })
  test('fechar antes e trazer de volta não conta a mesma semana duas vezes', async () => {
    const t = await criar()
    expect((await pedir('POST', '/api/semanas/2026-W51/fechar')).corpo).toEqual({ roladas: 1 })
    expect((await pedir('POST', '/api/semanas/2026-W51/fechar')).corpo).toEqual({ roladas: 0 })
    const rolada = (await pedir('GET', `/api/tarefas/${t.id}`)).corpo
    expect(rolada).toMatchObject({ dia: '2026-12-23', rolagens: 1 })
    await pedir('POST', '/api/tarefas/mover', { itens: [{ id: t.id, versao: rolada.versao, dia: '2026-12-17' }] })
    agora = new Date('2026-12-22T15:00:00Z')
    expect((await pedir('GET', `/api/tarefas/${t.id}`)).corpo).toMatchObject({ dia: '2026-12-24', rolagens: 1 })
  })
  test('só fecha a semana atual', async () => {
    expect((await pedir('POST', '/api/semanas/2026-W50/fechar')).status).toBe(409)
    expect((await pedir('POST', '/api/semanas/2026-W52/fechar')).status).toBe(409)
  })
  test('data fixa fica e aparece como perdida; ao deixar de ser fixa, volta para a semana atual', async () => {
    const t = await criar({ fixa: true })
    agora = new Date('2026-12-22T15:00:00Z')
    expect((await pedir('GET', '/api/semanas/2026-W51/relatorio')).corpo.conta).toMatchObject({ perdida: 1, rolou: 0 })
    const r = await pedir('PUT', `/api/tarefas/${t.id}`, { ...nova, fixa: false, versao: 1 })
    expect(r.corpo.tarefa).toMatchObject({ dia: '2026-12-23', rolagens: 1 })
  })
  test('reabrir tarefa de semana fechada a traz para a atual', async () => {
    const t = await criar()
    await pedir('POST', `/api/tarefas/${t.id}/situacao`, { situacao: 'feita', versao: 1 })
    agora = new Date('2026-12-22T15:00:00Z')
    const r = await pedir('POST', `/api/tarefas/${t.id}/situacao`, { situacao: 'a_fazer', versao: 2 })
    expect(r.corpo.tarefa).toMatchObject({ dia: '2026-12-23', feitaEm: null, rolagens: 1 })
  })
})

describe('mover', () => {
  test('grava, e a versão velha recebe conflito', async () => {
    const t = await criar()
    expect((await pedir('POST', '/api/tarefas/mover', { itens: [{ id: t.id, versao: 1, dia: '2026-12-18' }] })).corpo.tarefas[0]).toMatchObject({ dia: '2026-12-18', versao: 2 })
    expect((await pedir('POST', '/api/tarefas/mover', { itens: [{ id: t.id, versao: 1, dia: '2026-12-19' }] })).status).toBe(409)
  })
  test('em lote é tudo ou nada', async () => {
    const [a, b] = [await criar(), await criar()]
    expect((await pedir('POST', '/api/tarefas/mover', { itens: [{ id: a.id, versao: 1, dia: '2026-12-18' }, { id: b.id, versao: 9, dia: '2026-12-18' }] })).status).toBe(409)
    expect((await pedir('GET', `/api/tarefas/${a.id}`)).corpo).toMatchObject({ dia: '2026-12-16', versao: 1 })
    expect((await pedir('POST', '/api/tarefas/mover', { itens: [{ id: a.id, versao: 1, dia: '2026-12-18' }, { id: a.id, versao: 1, dia: '2026-12-19' }] })).status).toBe(400)
  })
  test('recusa semana fechada e tarefa encerrada', async () => {
    const t = await criar()
    expect((await pedir('POST', '/api/tarefas/mover', { itens: [{ id: t.id, versao: 1, dia: '2026-12-11' }] })).corpo.erro).toBe('Essa semana já fechou')
    expect((await pedir('POST', '/api/tarefas', { ...nova, dia: '2026-12-13' })).status).toBe(422)
    await pedir('POST', `/api/tarefas/${t.id}/situacao`, { situacao: 'feita', versao: 1 })
    expect((await pedir('POST', '/api/tarefas/mover', { itens: [{ id: t.id, versao: 2, dia: '2026-12-18' }] })).status).toBe(422)
  })
  test('avisa de feriado, fim de semana, ausência e prazo, sem impedir', async () => {
    const id = await pessoa()
    await pedir('POST', `/api/pessoas/${id}/ausencias`, { inicio: '2026-12-24', fim: '2026-12-25', motivo: '' })
    const r = await pedir('POST', '/api/tarefas', { ...nova, pessoaId: id, dia: '2026-12-25', prazo: '2026-12-20' })
    expect(r.status).toBe(201)
    expect(r.corpo.alertas).toEqual(['Ana está fora nesse dia', 'O dia é feriado', 'Passou do prazo'])
    expect((await pedir('POST', '/api/tarefas', { ...nova, dia: '2026-12-19' })).corpo.alertas).toEqual(['O dia cai no fim de semana'])
  })
})

describe('tarefas', () => {
  test('entrada inválida', async () => {
    for (const p of [{ titulo: ' ' }, { dia: '2027-02-29' }, { minutos: 0 }, { impacto: 6 }, { tipo: 'outro' }, { pessoaId: undefined }]) expect((await pedir('POST', '/api/tarefas', { ...nova, ...p })).status).toBe(400)
    expect((await app.request('/api/tarefas', { method: 'POST', body: '{' })).status).toBe(400)
    expect((await pedir('POST', '/api/tarefas', { ...nova, pessoaId: 99 })).status).toBe(404)
    expect((await pedir('GET', '/api/tarefas/abc')).status).toBe(400)
  })
  test('apaga a nova, mas não a que tem histórico', async () => {
    const a = await criar()
    expect((await pedir('DELETE', `/api/tarefas/${a.id}`)).status).toBe(204)
    expect((await pedir('GET', `/api/tarefas/${a.id}`)).status).toBe(404)
    const b = await criar()
    await pedir('POST', `/api/tarefas/${b.id}/situacao`, { situacao: 'feita', versao: 1 })
    expect((await pedir('DELETE', `/api/tarefas/${b.id}`)).status).toBe(409)
  })
})

describe('campanhas', () => {
  test('leva as tarefas abertas e deixa as feitas', async () => {
    const c = (await pedir('POST', '/api/campanhas', camp)).corpo
    const a = await criar({ campanhaId: c.id })
    const b = await criar({ campanhaId: c.id })
    await pedir('POST', `/api/tarefas/${b.id}/situacao`, { situacao: 'feita', versao: 1 })
    const r = await pedir('PUT', `/api/campanhas/${c.id}`, { ...camp, inicio: '2026-12-16', fim: '2026-12-22', versao: 1, levarTarefas: true })
    expect(r.corpo.movidas).toBe(1)
    expect((await pedir('GET', `/api/tarefas/${a.id}`)).corpo.dia).toBe('2026-12-18')
    expect((await pedir('GET', `/api/tarefas/${b.id}`)).corpo.dia).toBe('2026-12-16')
  })
  test('se uma tarefa cairia em semana fechada, nada muda', async () => {
    const c = (await pedir('POST', '/api/campanhas', camp)).corpo
    const a = await criar({ campanhaId: c.id, dia: '2026-12-30' })
    const b = await criar({ campanhaId: c.id, dia: '2026-12-14' })
    expect((await pedir('PUT', `/api/campanhas/${c.id}`, { ...camp, inicio: '2026-12-10', versao: 1, levarTarefas: true })).status).toBe(422)
    expect((await pedir('GET', `/api/tarefas/${a.id}`)).corpo.dia).toBe('2026-12-30')
    expect((await pedir('GET', `/api/tarefas/${b.id}`)).corpo.dia).toBe('2026-12-14')
    expect((await pedir('GET', '/api/campanhas')).corpo[0]).toMatchObject({ inicio: '2026-12-14', versao: 1 })
  })
  test('período invertido, versão velha e exclusão com tarefas', async () => {
    expect((await pedir('POST', '/api/campanhas', { ...camp, fim: '2026-12-01' })).corpo.erro).toBe('fim: vem antes do início')
    const c = (await pedir('POST', '/api/campanhas', camp)).corpo
    expect((await pedir('PUT', `/api/campanhas/${c.id}`, { ...camp, versao: 5, levarTarefas: false })).status).toBe(409)
    await criar({ campanhaId: c.id })
    expect((await pedir('DELETE', `/api/campanhas/${c.id}`)).status).toBe(409)
    const vazia = (await pedir('POST', '/api/campanhas', camp)).corpo
    expect((await pedir('DELETE', `/api/campanhas/${vazia.id}`)).status).toBe(204)
  })
})

describe('semana e equipe', () => {
  test('sugere adiar o que passa da capacidade, e aplicar resolve', async () => {
    const id = await pessoa('Ana', 300)
    await criar({ titulo: 'Forte', pessoaId: id, minutos: 240, impacto: 5 })
    await criar({ titulo: 'Fraca', pessoaId: id, minutos: 120, impacto: 1 })
    const s = (await pedir('GET', '/api/semanas/2026-W51')).corpo
    expect(s.tarefas.map((t: { titulo: string }) => t.titulo)).toEqual(['Forte', 'Fraca'])
    expect(s.alivio[0]).toMatchObject({ pessoaId: id, excesso: 60 })
    expect(s.alivio[0].adiar).toMatchObject([{ titulo: 'Fraca', semana: '2026-W52', dia: '2026-12-23', cabe: true }])
    const [a] = s.alivio[0].adiar
    await pedir('POST', '/api/tarefas/mover', { itens: [{ id: a.id, versao: a.versao, dia: a.dia }] })
    expect((await pedir('GET', '/api/semanas/2026-W51')).corpo.alivio).toEqual([])
  })
  test('não sugere adiar o que estouraria o prazo', async () => {
    const id = await pessoa('Ana', 60)
    await criar({ pessoaId: id, prazo: '2026-12-22' as never })
    const [a] = (await pedir('GET', '/api/semanas/2026-W51')).corpo.alivio
    expect(a).toMatchObject({ excesso: 60, adiar: [] })
  })
  test('ponto facultativo muda a capacidade quando ligado', async () => {
    const id = await pessoa('Ana', 600)
    const cap = async () => (await pedir('GET', '/api/semanas/2027-W06')).corpo.lotacoes.find((l: { pessoaId: number }) => l.pessoaId === id).capacidade
    expect(await cap()).toBe(600)
    await pedir('PUT', '/api/config', { folgaFacultativo: true })
    expect(await cap()).toBe(360)
  })
  test('nome repetido, ausência sobreposta e inativar com tarefa aberta', async () => {
    const id = await pessoa()
    expect((await pedir('POST', '/api/pessoas', { nome: 'Ana', papel: '', minutosSemana: 60, ativa: true })).status).toBe(409)
    const a = await pedir('POST', `/api/pessoas/${id}/ausencias`, { inicio: '2026-12-20', fim: '2026-12-25', motivo: '' })
    expect((await pedir('POST', `/api/pessoas/${id}/ausencias`, { inicio: '2026-12-25', fim: '2026-12-26', motivo: '' })).status).toBe(409)
    expect((await pedir('DELETE', `/api/ausencias/${a.corpo.id}`)).status).toBe(204)
    expect((await pedir('DELETE', `/api/ausencias/${a.corpo.id}`)).status).toBe(404)
    const t = await criar({ pessoaId: id })
    const inativa = { nome: 'Ana', papel: '', minutosSemana: 600, ativa: false }
    expect((await pedir('PUT', `/api/pessoas/${id}`, inativa)).corpo.erro).toBe('Ana ainda tem 1 tarefa aberta')
    await pedir('POST', `/api/tarefas/${t.id}/situacao`, { situacao: 'cancelada', versao: 1 })
    expect((await pedir('PUT', `/api/pessoas/${id}`, inativa)).status).toBe(200)
    expect((await pedir('POST', '/api/tarefas', { ...nova, pessoaId: id })).status).toBe(422)
  })
  test('semana e mês inválidos', async () => {
    for (const u of ['/api/semanas/2025-W53', '/api/semanas/2026-51', '/api/calendario?mes=2026-13', '/api/datas?de=2026-13']) expect((await pedir('GET', u)).status).toBe(400)
  })
})

describe('datas e iCalendar', () => {
  test('mostra a campanha que cobre a data', async () => {
    await pedir('POST', '/api/campanhas', { ...camp, inicio: '2027-05-01', fim: '2027-05-08' })
    const d = (await pedir('GET', '/api/datas?de=2026-09')).corpo.datas as { nome: string; campanhas: { nome: string }[] }[]
    expect(d.find((x) => x.nome === 'Dia das Mães')!.campanhas.map((c) => c.nome)).toEqual(['Verão'])
    expect(d.find((x) => x.nome === 'Dia dos Pais')!.campanhas).toEqual([])
    expect([d[0]!.nome, d.at(-1)!.nome]).toEqual(['Independência', 'Dia dos Pais']) // doze meses a partir de setembro
  })
  test('exporta tudo ou só o de uma pessoa', async () => {
    const id = await pessoa()
    await pedir('POST', '/api/campanhas', camp)
    await criar({ titulo: 'Da Ana, urgente', pessoaId: id })
    await criar({ titulo: 'De ninguém' })
    const r = await app.request('/api/calendario.ics?datas=1')
    expect(r.headers.get('content-type')).toBe('text/calendar; charset=utf-8')
    const tudo = await r.text()
    expect(tudo.match(/BEGIN:VEVENT/g)).toHaveLength(3 + 5) // e Natal, Ano-Novo, dois dias de Carnaval e Dia da Mulher
    const dela = await (await app.request(`/api/calendario.ics?pessoa=${id}`)).text()
    expect(dela.match(/BEGIN:VEVENT/g)).toHaveLength(1)
    expect(dela).toContain('SUMMARY:Da Ana\\, urgente\r\n')
    expect((await pedir('GET', '/api/calendario.ics?de=2027-01-02&ate=2027-01-01')).status).toBe(400)
    expect((await pedir('GET', '/api/calendario.ics?pessoa=99')).status).toBe(404)
  })
})

describe('semente', () => {
  test.each(['2026-12-22T21:00:00Z', '2027-01-01T12:00:00Z', '2027-02-28T12:00:00Z', '2028-02-29T12:00:00Z'])('serve em %s e não entra duas vezes', async (quando) => {
    agora = new Date(quando)
    semear(db, agora)
    const antes = db.get('SELECT count(*) AS n FROM tarefa')
    semear(db, agora)
    expect(db.get('SELECT count(*) AS n FROM tarefa')).toEqual(antes)
    const base = (await pedir('GET', '/api/base')).corpo
    const r = (await pedir('GET', `/api/semanas/${base.semana}/relatorio`)).corpo
    expect(r.itens.length).toBeGreaterThan(5)
    expect(r.serie.every((s: { minutosPlanejados: number }) => s.minutosPlanejados > 0)).toBe(true)
    // As duas tarefas paradas de propósito chegam roladas à semana atual.
    expect(r.itens.filter((i: { tarefa: { rolagens: number } }) => i.tarefa.rolagens > 0).length).toBeGreaterThanOrEqual(2)
  })
})
