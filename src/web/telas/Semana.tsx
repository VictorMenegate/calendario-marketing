import { useState } from 'react'
import { ausenteEm } from '../../core/capacidade.ts'
import { fimDeSemana, semanaDe, semanaValida, somarSemanas } from '../../core/datas.ts'
import { horas } from '../../core/relatorio.ts'
import { TIPOS, aberta, type Situacao, type Tarefa } from '../../core/tipos.ts'
import { useArraste } from '../arraste.tsx'
import { Iniciais, Medidor, Navegar, Rolou, diaCurto, diaSemana, mover, mudou, numeroDoDia, periodoDaSemana, semanaCurta, useBase, useTela, type Alivio, type DadosSemana, type TarefaPontuada } from '../comum.tsx'
import { api } from '../kit/api.ts'
import { useRota } from '../kit/rota.ts'
import { Abas, Botao, Cartao, Dialogo, Estado, Tabela, Topo, tentar } from '../kit/ui.tsx'

const concluir = (t: Tarefa) => {
  const situacao: Situacao = t.situacao === 'feita' ? 'a_fazer' : 'feita'
  return tentar(() => api(`/api/tarefas/${t.id}/situacao`, 'POST', { situacao, versao: t.versao })).then(mudou)
}
const resta = (a: Alivio) => a.excesso - a.adiar.reduce((s, x) => s + x.minutos, 0)
const Feita = ({ t }: { t: Tarefa }) => <input type="checkbox" className="feita" aria-label={`Feita: ${t.titulo}`} checked={t.situacao === 'feita'} disabled={t.situacao === 'cancelada'} onChange={() => concluir(t)} />

export function Semana() {
  const { base, abrir } = useBase()
  const pedida = useRota().partes[1]
  const semana = pedida && semanaValida(pedida) ? pedida : base.semana
  const { dados, ...estado } = useTela<DadosSemana>(`/api/semanas/${semana}`)
  const [aba, setAba] = useState<'quadro' | 'fila'>('quadro')
  const [fechando, setFechando] = useState(false)
  const nomeDe = (id: number | null) => base.pessoas.find((p) => p.id === id)?.nome
  const corDe = (id: number | null) => `cor-${base.campanhas.find((c) => c.id === id)?.cor ?? 'nenhuma'}`
  const visiveis = dados?.tarefas.filter((t) => t.situacao !== 'cancelada') ?? []
  const linhas = [...base.pessoas.filter((p) => p.ativa || visiveis.some((t) => t.pessoaId === p.id)), ...(visiveis.some((t) => t.pessoaId === null) ? [null] : [])]
  const ids = linhas.map((p) => p?.id ?? null)
  const dias = dados?.dias.filter((d) => !fimDeSemana(d) || visiveis.some((t) => t.dia === d)) ?? []
  const arraste = useArraste((de, tecla) => {
    const c = dias.indexOf(de.dia) + ({ ArrowLeft: -1, ArrowRight: 1 }[tecla] ?? 0)
    const l = ids.indexOf(de.pessoaId ?? null) + ({ ArrowUp: -1, ArrowDown: 1 }[tecla] ?? 0)
    return tecla.startsWith('Arrow') && dias[c] && l >= 0 && l < ids.length ? { dia: dias[c]!, pessoaId: ids[l]! } : null
  })
  const vaoRolar = visiveis.filter((t) => aberta(t) && !t.fixa)
  const fechar = async () => {
    setFechando(false)
    await tentar(() => api(`/api/semanas/${semana}/fechar`, 'POST'), 'Semana fechada')
    await mudou()
  }
  return (
    <>
      <Topo titulo={`Semana ${Number(semana.slice(6))}`} sub={periodoDaSemana(semana)}>
        <Navegar oQue="Semana" rotulo="Esta semana" anterior={`/semana/${somarSemanas(semana, -1)}`} proximo={`/semana/${somarSemanas(semana, 1)}`} agora="/semana" />
        {semana === base.semana && vaoRolar.length > 0 && <Botao onClick={() => setFechando(true)}>Fechar semana</Botao>}
        <Botao tipo="primario" onClick={() => abrir.novaTarefa({ dia: semana > base.semana ? dados?.dias[0] : base.hoje })}>Nova tarefa</Botao>
      </Topo>
      <Estado {...estado}>{dados && <>
        {dados.alivio.map((a) => (
          <section key={a.pessoaId} className="alivio">
            <div><b>{nomeDe(a.pessoaId)}</b> passa {horas(a.excesso)} da capacidade</div>
            {a.adiar.length ? <>
              <ul>{a.adiar.map((x) => <li key={x.id}>{x.titulo} <span>{horas(x.minutos)}, para {diaSemana(x.dia)} {diaCurto(x.dia)}{x.cabe ? '' : ', que também está cheia'}</span></li>)}{resta(a) > 0 && <li><span>Ainda passa {horas(resta(a))}</span></li>}</ul>
              <Botao pequeno onClick={() => mover(a.adiar.map(({ id, versao, dia }) => ({ id, versao, dia })), 'Adiado')}>Adiar</Botao>
            </> : <span className="mudo">Nada pode ser adiado sem perder data ou prazo</span>}
          </section>))}
        <Abas atual={aba} aoTrocar={setAba} itens={[{ id: 'quadro', rotulo: 'Quadro' }, { id: 'fila', rotulo: 'Fila', conta: visiveis.filter(aberta).length }]} />
        {aba === 'quadro' ? (
          <div className={`quadro ${arraste.preso ? 'arrastando' : ''}`}><table style={{ minWidth: 170 + dias.length * 140 }}>
            <thead><tr><th scope="col">Pessoa</th>{dias.map((d) => {
              const m = dados.marcos.find((x) => x.dia === d)
              return <th scope="col" key={d} className={d === dados.hoje ? 'hoje' : ''}>{diaSemana(d)} <b>{numeroDoDia(d)}</b>{m && <span className={`marco ${m.tipo}`}>{m.nome}</span>}</th>
            })}</tr></thead>
            <tbody>{linhas.map((p) => {
              const l = dados.lotacoes.find((x) => x.pessoaId === (p?.id ?? null))
              return (
                <tr key={p?.id ?? 'ninguem'}><th scope="row"><span className="linha-flex"><Iniciais nome={p?.nome} />{p?.nome ?? 'Sem responsável'}</span>{l && (p ? <Medidor {...l} /> : <small className="mudo">{horas(l.carga)}</small>)}</th>
                  {dias.map((d) => {
                    const alvo = { dia: d, pessoaId: p?.id ?? null }
                    const fora = !!p && ausenteEm(d, dados.ausencias.filter((a) => a.pessoaId === p.id))
                    return (
                      <td key={d} data-dia={d} className={`${fimDeSemana(d) || fora || dados.folgas.includes(d) ? 'parado' : ''} ${arraste.classe(alvo)}`} {...arraste.celula(alvo)}>
                        {fora && <small className="mudo">{dados.ausencias.find((a) => a.pessoaId === p!.id && a.inicio <= d && a.fim >= d)?.motivo || 'Fora'}</small>}
                        {visiveis.filter((t) => t.dia === d && t.pessoaId === (p?.id ?? null)).map((t) => (
                          <div key={t.id} className={`cartinha ${corDe(t.campanhaId)} ${t.situacao} ${arraste.preso?.t.id === t.id ? 'na-mao' : ''}`}>
                            <Feita t={t} /><button type="button" {...arraste.item(t, alvo)} onClick={() => abrir.tarefa(t.id)}><span>{t.titulo}</span><small>{horas(t.minutos)}{t.situacao === 'fazendo' && ' · fazendo'}{t.fixa && ' · fixa'} <Rolou vezes={t.rolagens} /></small></button>
                          </div>))}
                      </td>
                    )
                  })}</tr>
              )
            })}</tbody>
          </table></div>
        ) : (
          <Cartao><Tabela<TarefaPontuada> linhas={visiveis.filter(aberta)} chave={(t) => t.id} vazio="Tudo feito" aoAbrir={(t) => abrir.tarefa(t.id)} colunas={[
            { titulo: '', largura: '40px', ver: (t) => <Feita t={t} /> },
            { titulo: 'Tarefa', ver: (t) => <>{t.titulo} <Rolou vezes={t.rolagens} /><small>{[TIPOS[t.tipo], base.campanhas.find((c) => c.id === t.campanhaId)?.nome].filter(Boolean).join(', ')}</small></> },
            { titulo: 'Responsável', ver: (t) => nomeDe(t.pessoaId) ?? <span className="mudo">Ninguém</span> },
            { titulo: 'Dia', ver: (t) => `${diaSemana(t.dia)} ${diaCurto(t.dia)}` },
            { titulo: 'Horas', num: true, ver: (t) => horas(t.minutos) },
            { titulo: 'Prioridade', largura: '230px', ver: (t) => <Parcelas t={t} /> },
          ]} />
          <p className="legenda"><span className="p-impacto">Impacto</span><span className="p-campanha">Campanha</span><span className="p-urgencia">Urgência</span><span className="p-rolagem">Rolagem</span></p></Cartao>
        )}
      </>}</Estado>
      {arraste.sobras}
      {fechando && <Dialogo titulo={`Fechar a semana ${Number(semana.slice(6))}`} aoFechar={() => setFechando(false)} pe={<Botao tipo="primario" onClick={fechar}>Rolar {vaoRolar.length} para a {semanaCurta(somarSemanas(semana, 1))}</Botao>}>
        <ul className="lista-dia">{vaoRolar.map((t) => <li key={t.id} className="linha-flex"><Iniciais nome={nomeDe(t.pessoaId)} />{t.titulo}<Rolou vezes={t.rolagens + (semanaDe(t.dia) === semana ? 1 : 0)} /></li>)}</ul>
      </Dialogo>}
    </>
  )
}

function Parcelas({ t }: { t: TarefaPontuada }) {
  const { total, impacto, campanha, urgencia, rolagem } = t.pontos
  return (
    <div className="parcelas" title={`Impacto ${impacto}, campanha ${campanha}, urgência ${urgencia}, rolagem ${rolagem}`}>
      <b>{total}</b><div>{Object.entries({ impacto, campanha, urgencia, rolagem }).map(([k, v]) => <i key={k} className={`p-${k}`} style={{ width: `${v}%` }} />)}</div>
    </div>
  )
}
