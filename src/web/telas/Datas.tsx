import { somarDias, somarMeses } from '../../core/datas.ts'
import { Navegar, diaSemana, nomeDoMes, numeroDoDia, useBase, useTela, type DadosDatas } from '../comum.tsx'
import { useRota } from '../kit/rota.ts'
import { Botao, Estado, Topo } from '../kit/ui.tsx'

export function Datas() {
  const { base, abrir } = useBase()
  const atual = base.hoje.slice(0, 7)
  const de = useRota().busca.get('de') ?? atual
  const { dados, ...estado } = useTela<DadosDatas>(`/api/datas?de=${encodeURIComponent(de)}`)
  const proxima = dados?.datas.find((d) => d.vende && d.faltam >= 0)
  return (
    <>
      <Topo titulo="Datas" sub={proxima && `${proxima.nome} em ${proxima.faltam} ${proxima.faltam === 1 ? 'dia' : 'dias'}`}>
        <Navegar oQue="Doze meses" rotulo="Hoje" anterior={`/datas?de=${somarMeses(de, -12)}`} proximo={`/datas?de=${somarMeses(de, 12)}`} agora="/datas" />
      </Topo>
      <Estado {...estado}>{dados && <div className="ano">{dados.meses.map((mes) => {
        const datas = dados.datas.filter((d) => d.dia.startsWith(mes))
        return (
          <section key={mes} className={mes === atual ? 'este' : mes < atual ? 'passado' : ''}>
            <h2><a href={`#/?mes=${mes}`}>{nomeDoMes(mes)}</a> <span>{mes.slice(0, 4)}</span></h2>
            <ul>{datas.map((d) => (
              <li key={d.nome} className={d.tipo}>
                <time dateTime={d.dia}><b>{numeroDoDia(d.dia)}</b>{diaSemana(d.dia)}</time>
                <div>{d.nome}{d.tipo !== 'comercial' && <small>{d.tipo === 'feriado' ? 'Feriado' : 'Facultativo'}</small>}
                  {d.vende && d.campanhas.map((c) => <button type="button" key={c.id} className={`etiqueta cor-${c.cor}`} onClick={() => abrir.campanha(base.campanhas.find((x) => x.id === c.id))}>{c.nome}</button>)}</div>
                {d.vende && d.faltam > 0 && !d.campanhas.length && <Botao pequeno aria-label={`Planejar ${d.nome}`}
                  onClick={() => { const inicio = somarDias(d.dia, -21); abrir.campanha({ nome: d.nome, inicio: inicio < base.hoje ? base.hoje : inicio, fim: d.dia, peso: 3 }) }}>Planejar</Botao>}
              </li>))}
              {!datas.length && <li className="mudo">Sem datas</li>}</ul>
          </section>
        )
      })}</div>}</Estado>
    </>
  )
}
