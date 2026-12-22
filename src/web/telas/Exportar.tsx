import { useState } from 'react'
import { somarDias, somarMeses } from '../../core/datas.ts'
import { useBase } from '../comum.tsx'
import { baixar } from '../kit/api.ts'
import { Botao, Campo, Dialogo, tentar } from '../kit/ui.tsx'

export function Exportar({ mes, aoFechar }: { mes: string; aoFechar: () => void }) {
  const { base } = useBase()
  const [de, setDe] = useState(`${mes}-01`)
  const [ate, setAte] = useState(somarDias(`${somarMeses(mes, 1)}-01`, -1))
  const [pessoa, setPessoa] = useState('')
  const [datas, setDatas] = useState(true)
  const enviar = async () => {
    const q = new URLSearchParams({ de, ate, datas: datas ? '1' : '0', ...(pessoa && { pessoa }) })
    if (await tentar(() => baixar(`/api/calendario.ics?${q}`, 'marketing.ics'), 'Arquivo gerado')) aoFechar()
  }
  return (
    <Dialogo titulo="Exportar .ics" aoFechar={aoFechar} pe={<Botao tipo="primario" disabled={!de || !ate} onClick={enviar}>Baixar</Botao>}>
      <div className="grade g3">
        <Campo rotulo="De">{(id) => <input id={id} type="date" value={de} onChange={(e) => setDe(e.target.value)} />}</Campo>
        <Campo rotulo="Até">{(id) => <input id={id} type="date" value={ate} onChange={(e) => setAte(e.target.value)} />}</Campo>
      </div>
      <Campo rotulo="Tarefas de">{(id) => <select id={id} value={pessoa} onChange={(e) => setPessoa(e.target.value)}><option value="">Todos, com campanhas</option>{base.pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>}</Campo>
      <label className="marcar"><input type="checkbox" checked={datas} onChange={(e) => setDatas(e.target.checked)} />Feriados e datas comerciais</label>
    </Dialogo>
  )
}
