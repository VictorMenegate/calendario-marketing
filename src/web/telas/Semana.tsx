import { useState } from 'react'
import { ausenteEm } from '../../core/capacidade.ts'
import { fimDeSemana, semanaDe, semanaValida, somarSemanas } from '../../core/datas.ts'
import { horas } from '../../core/relatorio.ts'
import { TIPOS, aberta, type Situacao, type Tarefa } from '../../core/tipos.ts'
import { useArraste } from '../arraste.tsx'
import { Iniciais, Medidor, Navegar, Rolou, diaCurto, diaSemana, maiuscula, mover, mudou, numeroDoDia, periodoDaSemana, semanaCurta, useBase, useTela, type Alivio, type DadosSemana, type TarefaPontuada } from '../comum.tsx'
import { api } from '../kit/api.ts'
import { useRota } from '../kit/rota.ts'
import { Abas, Botao, Dialogo, Estado, Topo, Vazio, tentar } from '../kit/ui.tsx'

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
  const [escolhido, setEscolhido] = useState(base.hoje)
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
  /** No celular o quadro mostra um dia por vez. */
  const foco = dias.includes(escolhido) ? escolhido : dias[0]
  const vaoRolar = visiveis.filter((t) => aberta(t) && !t.fixa)
  const fechar = async () => {
    setFechando(false)
    await tentar(() => api(`/api/semanas/${semana}/fechar`, 'POST'), 'Semana fechada')
    await mudou()
  }
  return (
    <>
      <Topo titulo={`Semana ${Number(semana.slice(6))}`} sub={periodoDaSemana(semana)}>
        <Abas atual={aba} aoTrocar={setAba} itens={[{ id: 'quadro', rotulo: 'Quadro' }, { id: 'fila', rotulo: 'Fila', conta: visiveis.filter(aberta).length }]} />
        <Navegar oQue="Semana" rotulo="Esta semana" anterior={`/semana/${somarSemanas(semana, -1)}`} proximo={`/semana/${somarSemanas(semana, 1)}`} agora="/semana" />
        {semana === base.semana && vaoRolar.length > 0 && <Botao onClick={() => setFechando(true)}>Fechar semana</Botao>}
      </Topo>
      <Estado {...estado}>{dados && <>
        {dados.alivio.map((a) => (
          <section key={a.pessoaId} className="alivio">
            <strong>+{horas(a.excesso)}</strong>
            <div><b>{nomeDe(a.pessoaId)} passa da capacidade</b>
              {a.adiar.length ? <ul>{a.adiar.map((x) => <li key={x.id}>{x.titulo}, {horas(x.minutos)}, para {diaSemana(x.dia)} {diaCurto(x.dia)}{x.cabe ? '' : ', que também está cheia'}</li>)}{resta(a) > 0 && <li>Ainda passa {horas(resta(a))}</li>}</ul>
                : <p>Nada pode ser adiado sem perder data ou prazo</p>}</div>
            {a.adiar.length > 0 && <Botao tipo="primario" onClick={() => mover(a.adiar.map(({ id, versao, dia }) => ({ id, versao, dia })), 'Adiado')}>Adiar</Botao>}
          </section>))}
        {aba === 'quadro' ? (
          <div className={`quadro ${arraste.preso ? 'arrastando' : ''}`}>
            <div className="dias-toque" role="group" aria-label="Dia">{dias.map((d) => <button type="button" key={d} aria-pressed={d === foco} className={dados.folgas.includes(d) ? 'rubro' : ''} onClick={() => setEscolhido(d)}><b>{numeroDoDia(d)}</b>{diaSemana(d)}</button>)}</div>
            <table>
            <thead><tr><th scope="col"><span className="so-leitor">Pessoa</span></th>{dias.map((d) => {
              const m = dados.marcos.find((x) => x.dia === d)
              return <th scope="col" key={d} className={`${d === dados.hoje ? 'hoje' : ''} ${dados.folgas.includes(d) ? 'rubro' : ''}`}><b>{numeroDoDia(d)}</b><span>{maiuscula(diaSemana(d))}{m && <span className={`marco ${m.tipo}`}>{m.nome}</span>}</span></th>
            })}</tr></thead>
            <tbody>{linhas.map((p) => {
              const l = dados.lotacoes.find((x) => x.pessoaId === (p?.id ?? null))
              return (
                <tr key={p?.id ?? 'ninguem'}><th scope="row"><b>{p?.nome ?? 'Sem responsável'}</b>{l && (p ? <Medidor {...l} /> : <small>{horas(l.carga)}</small>)}</th>
                  {dias.map((d) => {
                    const alvo = { dia: d, pessoaId: p?.id ?? null }
                    const fora = !!p && ausenteEm(d, dados.ausencias.filter((a) => a.pessoaId === p.id))
                    return (
                      <td key={d} data-dia={d} className={`${fimDeSemana(d) || fora || dados.folgas.includes(d) ? 'parado' : ''} ${d === foco ? 'foco' : ''} ${arraste.classe(alvo)}`} {...arraste.celula(alvo)}>
                        {fora && <small>{dados.ausencias.find((a) => a.pessoaId === p!.id && a.inicio <= d && a.fim >= d)?.motivo || 'Fora'}</small>}
                        {visiveis.filter((t) => t.dia === d && t.pessoaId === (p?.id ?? null)).map((t) => (
                          <div key={t.id} className={`cartinha ${corDe(t.campanhaId)} ${t.situacao} ${arraste.preso?.t.id === t.id ? 'na-mao' : ''}`} style={{ minHeight: 34 + (t.minutos / 60) * 8 }}>
                            <Feita t={t} /><button type="button" {...arraste.item(t, alvo)} onClick={() => abrir.tarefa(t.id)}><span>{t.titulo}</span><small>{[horas(t.minutos), t.situacao === 'fazendo' && 'fazendo', t.fixa && 'fixa'].filter(Boolean).join(', ')} <Rolou vezes={t.rolagens} /></small></button>
                          </div>))}
                      </td>
                    )
                  })}</tr>
              )
            })}</tbody>
          </table></div>
        ) : (
          <section className="fila">{visiveis.some(aberta) ? <ol>{visiveis.filter(aberta).map((t) => (
            <li key={t.id}><Feita t={t} /><button type="button" onClick={() => abrir.tarefa(t.id)}>
              <Parcelas t={t} />
              <span className="fila-nome"><b>{t.titulo} <Rolou vezes={t.rolagens} /></b><small className={corDe(t.campanhaId)}>{[TIPOS[t.tipo], base.campanhas.find((c) => c.id === t.campanhaId)?.nome].filter(Boolean).join(', ')}</small></span>
              <span className="fila-quem">{nomeDe(t.pessoaId) ?? 'Ninguém'}</span><span className="fila-dia">{diaSemana(t.dia)} {diaCurto(t.dia)}</span><span className="fila-horas">{horas(t.minutos)}</span>
            </button></li>))}</ol> : <Vazio>Tudo feito</Vazio>}
            <p className="legenda"><span className="p-impacto">Impacto</span><span className="p-campanha">Campanha</span><span className="p-urgencia">Urgência</span><span className="p-rolagem">Rolagem</span></p></section>
        )}
      </>}</Estado>
      {arraste.sobras}
      {fechando && <Dialogo rotulo={`Fechar a semana ${Number(semana.slice(6))}`} aoFechar={() => setFechando(false)} pe={<Botao tipo="primario" onClick={fechar}>Rolar {vaoRolar.length} para a {semanaCurta(somarSemanas(semana, 1))}</Botao>}>
        <ul className="vao-rolar">{vaoRolar.map((t) => <li key={t.id}><Iniciais nome={nomeDe(t.pessoaId)} /><span>{t.titulo}</span><Rolou vezes={t.rolagens + (semanaDe(t.dia) === semana ? 1 : 0)} /></li>)}</ul>
      </Dialogo>}
    </>
  )
}

function Parcelas({ t }: { t: TarefaPontuada }) {
  const { total, impacto, campanha, urgencia, rolagem } = t.pontos
  return (
    <span className="parcelas" title={`Impacto ${impacto}, campanha ${campanha}, urgência ${urgencia}, rolagem ${rolagem}`}>
      <b>{total}</b><span>{Object.entries({ impacto, campanha, urgencia, rolagem }).map(([k, v]) => <i key={k} className={`p-${k}`} style={{ width: `${v}%` }} />)}</span>
    </span>
  )
}
