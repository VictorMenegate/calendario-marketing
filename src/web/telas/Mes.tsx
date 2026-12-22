import { useMemo, useState, type DragEvent } from 'react'
import { distancia, fimDeSemana, somarDias, somarMeses, type Dia } from '../../core/datas.ts'
import { montarFaixas } from '../../core/faixas.ts'
import { CANAIS, TIPOS, type Campanha, type Tarefa } from '../../core/tipos.ts'
import { useArraste } from '../arraste.tsx'
import { DIAS, Iniciais, Medidor, Navegar, Rolou, diaLongo, nomeDoMes, numeroDoDia, semanaCurta, useBase, useTela, type DadosMes } from '../comum.tsx'
import { useRota } from '../kit/rota.ts'
import { Botao, Dialogo, Estado, Vazio } from '../kit/ui.tsx'
import { Exportar } from './Exportar.tsx'

const VISIVEIS = 3
const SETAS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

export function Mes() {
  const { base, abrir } = useBase()
  const atual = base.hoje.slice(0, 7)
  const mes = useRota().busca.get('mes') ?? atual
  const { dados, ...estado } = useTela<DadosMes>(`/api/calendario?mes=${encodeURIComponent(mes)}`)
  const [pessoa, setPessoa] = useState('')
  const [canal, setCanal] = useState('')
  const [tipo, setTipo] = useState('')
  const [dia, setDia] = useState<Dia | null>(null)
  const [exportando, setExportando] = useState(false)
  const [faixa, setFaixa] = useState<{ c: Campanha; dia: Dia } | null>(null)
  const todos = useMemo(() => dados?.grade.flatMap((g) => g.dias) ?? [], [dados])
  const arraste = useArraste((de, tecla) => {
    const para = SETAS[tecla] && somarDias(de.dia, SETAS[tecla])
    return para && todos.includes(para) ? { dia: para } : null
  })
  const faixas = useMemo(() => (dados ? montarFaixas(dados.campanhas, dados.grade.map((g) => g.dias)) : []), [dados])
  const nomeDe = (id: number | null) => base.pessoas.find((p) => p.id === id)?.nome
  const corDe = (id: number | null) => `cor-${dados?.campanhas.find((c) => c.id === id)?.cor ?? base.campanhas.find((c) => c.id === id)?.cor ?? 'nenhuma'}`

  const tarefas = (dados?.tarefas ?? []).filter((t) =>
    (!pessoa || (pessoa === 'ninguem' ? t.pessoaId === null : t.pessoaId === Number(pessoa))) && (!canal || t.canal === canal) && (!tipo || t.tipo === tipo))
  const doDia = (d: Dia) => tarefas.filter((t) => t.dia === d)
  const lotacao = (semana: string) => (dados?.lotacoes ?? []).filter((l) => l.semana === semana && (!pessoa || String(l.pessoaId ?? 'ninguem') === pessoa))
    .reduce((s, l) => ({ carga: s.carga + l.carga, capacidade: s.capacidade + l.capacidade }), { carga: 0, capacidade: 0 })

  const situacao = (t: Tarefa) => (t.situacao === 'feita' ? 'feita' : t.fixa && dados && t.dia < dados.hoje ? 'perdida' : '')
  const linha = (t: Tarefa) => (
    <li key={t.id}><button type="button" className={`ficha larga ${corDe(t.campanhaId)} ${situacao(t)}`} onClick={() => { setDia(null); abrir.tarefa(t.id) }}>
      <span>{t.titulo}<small>{TIPOS[t.tipo]}, {CANAIS[t.canal]}</small></span><Rolou vezes={t.rolagens} /><Iniciais nome={nomeDe(t.pessoaId)} />
    </button></li>
  )
  const pegarFaixa = (e: DragEvent<HTMLElement>, c: Campanha, dias: Dia[]) => {
    const r = e.currentTarget.getBoundingClientRect()
    const d = dias[Math.min(dias.length - 1, Math.floor(((e.clientX - r.left) / r.width) * dias.length))]!
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', c.nome)
    setTimeout(() => setFaixa({ c, dia: d }))
  }
  const soltarFaixa = (e: DragEvent, d: Dia) => {
    if (!faixa) return
    e.preventDefault()
    const n = distancia(faixa.dia, d)
    setFaixa(null)
    if (n) abrir.campanha({ ...faixa.c, inicio: somarDias(faixa.c.inicio, n), fim: somarDias(faixa.c.fim, n) })
  }

  const agenda = dados ? todos.filter((d) => d.startsWith(mes) && (mes !== atual || d >= dados.hoje) && doDia(d).length) : []
  return (
    <>
      <header className="cabeca-mes">
        <h1>{nomeDoMes(mes)} <span>{mes.slice(0, 4)}</span></h1>
        <Navegar oQue="Mês" rotulo="Hoje" anterior={`/?mes=${somarMeses(mes, -1)}`} proximo={`/?mes=${somarMeses(mes, 1)}`} agora="/" />
        <div className="acoes">
          <select aria-label="Pessoa" value={pessoa} onChange={(e) => setPessoa(e.target.value)}><option value="">Todos</option>{base.pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}<option value="ninguem">Sem responsável</option></select>
          <select aria-label="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="">Tipos</option>{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select aria-label="Canal" value={canal} onChange={(e) => setCanal(e.target.value)}><option value="">Canais</option>{Object.entries(CANAIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <Botao onClick={() => setExportando(true)}>Exportar</Botao>
          <Botao tipo="primario" onClick={() => abrir.novaTarefa()}>Nova tarefa</Botao>
        </div>
      </header>
      <Estado {...estado}>{dados && <>
        <section className={`mes ${arraste.preso || faixa ? 'arrastando' : ''}`} aria-label={`${nomeDoMes(mes)} de ${mes.slice(0, 4)}`}>
          <div className="dias-nome" aria-hidden="true"><span />{DIAS.map((d) => <span key={d}>{d}</span>)}</div>
          {dados.grade.map((g, i) => {
            const trechos = faixas[i] ?? []
            const trilhas = Math.max(0, ...trechos.map((t) => t.trilha + 1))
            return (
              <div key={g.semana} className={`semana ${g.semana === base.semana ? 'esta' : g.semana < base.semana ? 'passada' : ''}`} style={{ gridTemplateRows: `30px repeat(${trilhas}, 24px) minmax(var(--alto), 1fr)` }}>
                <a className="margem" href={`#/semana/${g.semana}`} aria-label={`Semana ${Number(g.semana.slice(6))}`}><b>{semanaCurta(g.semana)}</b><Medidor {...lotacao(g.semana)} /></a>
                {g.dias.map((d, c) => {
                  const lista = doDia(d)
                  const marcos = dados.marcos.filter((m) => m.dia === d)
                  const mostra = lista.length > VISIVEIS + 1 ? lista.slice(0, VISIVEIS) : lista
                  return (
                    <div key={d} data-dia={d} style={{ gridColumn: c + 2, paddingTop: 30 + trilhas * 24 }}
                      className={`dia ${d.startsWith(mes) ? '' : 'fora'} ${fimDeSemana(d) || dados.folgas.includes(d) ? 'parado' : ''} ${d === dados.hoje ? 'hoje' : ''} ${arraste.classe({ dia: d })}`}
                      onClick={(e) => { if (e.target === e.currentTarget && d >= dados.grade[0]!.dias[0]!) setDia(d) }}
                      {...arraste.celula({ dia: d })} {...(faixa ? { onDragOver: (e: DragEvent) => e.preventDefault(), onDrop: (e: DragEvent) => soltarFaixa(e, d) } : {})}>
                      <header><button type="button" className="numero" aria-label={diaLongo(d)} onClick={() => setDia(d)}>{numeroDoDia(d)}</button>
                        {marcos.slice(0, 1).map((m) => <span key={m.nome} className={`marco ${m.tipo}`} title={marcos.map((x) => x.nome).join(', ')}>{m.nome}</span>)}</header>
                      <ul>{mostra.map((t) => (
                        <li key={t.id}><button type="button" className={`ficha ${corDe(t.campanhaId)} ${situacao(t)} ${arraste.preso?.t.id === t.id ? 'na-mao' : ''}`} title={t.titulo} {...arraste.item(t, { dia: t.dia })} onClick={() => abrir.tarefa(t.id)}>
                          <span>{t.titulo}</span><Rolou vezes={t.rolagens} /><Iniciais nome={nomeDe(t.pessoaId)} />
                        </button></li>))}
                        {lista.length > mostra.length && <li><button type="button" className="mais" onClick={() => setDia(d)}>+{lista.length - mostra.length}</button></li>}
                      </ul>
                    </div>
                  )
                })}
                {trechos.map((t) => (
                  <button type="button" key={t.item.id} className={`faixa cor-${t.item.cor} ${t.comeca ? 'comeca' : ''} ${t.termina ? 'termina' : ''}`} style={{ gridColumn: `${t.de + 2} / ${t.ate + 3}`, gridRow: t.trilha + 2 }}
                    draggable onDragStart={(e) => pegarFaixa(e, t.item, g.dias.slice(t.de, t.ate + 1))} onDragEnd={() => setFaixa(null)} onClick={() => abrir.campanha(t.item)} title={t.item.nome}><span>{t.item.nome}</span></button>
                ))}
              </div>
            )
          })}
        </section>
        <section className="agenda" aria-label="Agenda">{agenda.length ? agenda.map((d) => <div key={d}><h2>{diaLongo(d)}</h2><ul>{doDia(d).map(linha)}</ul></div>) : <Vazio>Nenhuma tarefa</Vazio>}</section>
      </>}</Estado>
      {arraste.sobras}
      {dia && dados && <Dialogo titulo={diaLongo(dia)} aoFechar={() => setDia(null)} pe={<Botao tipo="primario" onClick={() => { setDia(null); abrir.novaTarefa({ dia, pessoaId: Number(pessoa) || null }) }}>Nova tarefa</Botao>}>
        {dados.marcos.filter((m) => m.dia === dia).map((m) => <p key={m.nome}><span className={`marco ${m.tipo}`}>{m.nome}</span></p>)}
        {doDia(dia).length ? <ul className="lista-dia">{doDia(dia).map(linha)}</ul> : <Vazio>Dia livre</Vazio>}
      </Dialogo>}
      {exportando && <Exportar mes={mes} aoFechar={() => setExportando(false)} />}
    </>
  )
}
