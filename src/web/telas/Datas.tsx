import { somarDias, somarMeses } from '../../core/datas.ts'
import { Navegar, diaLongo, diaSemana, maiuscula, nomeDoMes, numeroDoDia, useBase, useTela, type DadosDatas } from '../comum.tsx'
import { useRota } from '../kit/rota.ts'
import { Botao, Estado } from '../kit/ui.tsx'

type Data = DadosDatas['datas'][number]
export function Datas() {
  const { base, abrir } = useBase()
  const atual = base.hoje.slice(0, 7)
  const de = useRota().busca.get('de') ?? atual
  const { dados, ...estado } = useTela<DadosDatas>(`/api/datas?de=${encodeURIComponent(de)}`)
  const proxima = dados?.datas.find((d) => d.vende && d.faltam >= 0)
  const planejar = (d: Data) => { const inicio = somarDias(d.dia, -21); abrir.campanha({ nome: d.nome, inicio: inicio < base.hoje ? base.hoje : inicio, fim: d.dia, peso: 3 }) }
  const campanhas = (d: Data) => d.campanhas.map((c) => <button type="button" key={c.id} className={`etiqueta cor-${c.cor}`} onClick={() => abrir.campanha(base.campanhas.find((x) => x.id === c.id))}>{c.nome}</button>)
  const algarismos = String(proxima?.faltam || 'Hoje').length
  return (
    <>
      <h1 className="so-leitor">Datas</h1>
      <Estado {...estado}>{dados && <div className="datas">
        <section className="contagem">{proxima ? <>
          <p>{maiuscula(diaLongo(proxima.dia))}</p>
          <strong style={{ '--n': algarismos } as React.CSSProperties}>{proxima.faltam || 'Hoje'}</strong>
          <h2>{proxima.faltam > 0 && <small>{proxima.faltam === 1 ? 'dia para' : 'dias para'}</small>}{proxima.nome}</h2>
          <div>{campanhas(proxima)}{!proxima.campanhas.length && proxima.faltam > 0 && <Botao tipo="primario" onClick={() => planejar(proxima)}>Planejar</Botao>}</div>
        </> : <><p>{nomeDoMes(de)} em diante</p><strong style={{ '--n': 4 } as React.CSSProperties}>{de.slice(0, 4)}</strong></>}</section>
        <section className="folhinha">
          <header><p>{maiuscula(nomeDoMes(dados.meses[0]!))} {dados.meses[0]!.slice(0, 4)} a {nomeDoMes(dados.meses[11]!)} {dados.meses[11]!.slice(0, 4)}</p>
            <Navegar oQue="Doze meses" rotulo="Hoje" anterior={`/datas?de=${somarMeses(de, -12)}`} proximo={`/datas?de=${somarMeses(de, 12)}`} agora="/datas" /></header>
          {dados.meses.map((mes) => {
            const datas = dados.datas.filter((d) => d.dia.startsWith(mes))
            return (
              <section key={mes} className={mes === atual ? 'este' : ''}>
                <h3><a href={`#/?mes=${mes}`}>{maiuscula(nomeDoMes(mes))}</a></h3>
                <ul>{datas.map((d) => (
                  <li key={d.nome} className={`${d.tipo} ${d.faltam < 0 ? 'passou-data' : ''}`}>
                    <time dateTime={d.dia}><b>{numeroDoDia(d.dia)}</b>{diaSemana(d.dia)}</time>
                    <span>{d.nome}{d.tipo !== 'comercial' && <small>{d.tipo === 'feriado' ? 'Feriado' : 'Facultativo'}</small>}</span>
                    {d.vende && d.campanhas.length > 0 && <div>{campanhas(d)}</div>}
                    {d.vende && d.faltam > 0 && !d.campanhas.length && <Botao aria-label={`Planejar ${d.nome}`} onClick={() => planejar(d)}>Planejar</Botao>}
                  </li>))}
                  {!datas.length && <li className="mudo">Sem datas</li>}</ul>
              </section>
            )
          })}
        </section>
      </div>}</Estado>
    </>
  )
}
