import { useState } from 'react'
import { somarDias } from '../../core/datas.ts'
import { CORES, type Campanha, type Cor } from '../../core/tipos.ts'
import { mudou, useBase } from '../comum.tsx'
import { api } from '../kit/api.ts'
import { Botao, Campo, Dialogo, avisar, tentar } from '../kit/ui.tsx'

/** Recebe a campanha já com datas novas quando a faixa foi arrastada no calendário. */
export function FormCampanha({ inicial, aoFechar }: { inicial: Partial<Campanha>; aoFechar: () => void }) {
  const { base, abrir } = useBase()
  const [salva] = useState(() => base.campanhas.find((c) => c.id === inicial.id))
  const [f, setF] = useState({
    nome: inicial.nome ?? '', objetivo: inicial.objetivo ?? '', inicio: inicial.inicio ?? base.hoje, fim: inicial.fim ?? somarDias(base.hoje, 13), peso: inicial.peso ?? 2,
    cor: inicial.cor ?? CORES[base.campanhas.length % CORES.length]!,
  })
  const [levar, setLevar] = useState(true)
  const muda = (p: Partial<typeof f>) => setF({ ...f, ...p })
  const mudouInicio = !!salva && f.inicio !== salva.inicio
  const salvar = async () => {
    const ok = await tentar(async () => {
      if (!salva) { await api('/api/campanhas', 'POST', f); avisar('Campanha criada'); return }
      const r = await api<{ movidas: number }>(`/api/campanhas/${salva.id}`, 'PUT', { ...f, versao: salva.versao, levarTarefas: mudouInicio && levar })
      avisar(r.movidas ? `Salvo, com ${r.movidas} ${r.movidas === 1 ? 'tarefa' : 'tarefas'}` : 'Salvo')
    })
    void mudou()
    if (ok) aoFechar()
  }
  const apagar = async () => { if (await tentar(() => api(`/api/campanhas/${salva!.id}`, 'DELETE'), 'Apagada')) { void mudou(); aoFechar() } }
  return (
    <Dialogo rotulo={salva ? 'Campanha' : 'Nova campanha'} titulo={f.nome.trim() || undefined} cor={`cor-${f.cor}`} aoFechar={aoFechar} pe={<>
      {salva && <><Botao tipo="perigo" onClick={apagar}>Apagar</Botao><Botao onClick={() => { aoFechar(); abrir.novaTarefa({ campanhaId: salva.id, dia: salva.inicio > base.hoje ? salva.inicio : base.hoje }) }}>Nova tarefa</Botao></>}
      <span className="cresce" /><Botao tipo="primario" disabled={!f.nome.trim() || !f.inicio || !f.fim} onClick={salvar}>Salvar</Botao></>}>
      <Campo rotulo="Nome">{(i) => <input id={i} autoFocus={!salva} maxLength={80} value={f.nome} onChange={(e) => muda({ nome: e.target.value })} />}</Campo>
      <Campo rotulo="Objetivo">{(i) => <textarea id={i} rows={2} maxLength={300} value={f.objetivo} onChange={(e) => muda({ objetivo: e.target.value })} />}</Campo>
      <div className="par">
        <Campo rotulo="Início">{(i) => <input id={i} type="date" value={f.inicio} onChange={(e) => muda({ inicio: e.target.value })} />}</Campo>
        <Campo rotulo="Fim">{(i) => <input id={i} type="date" min={f.inicio} value={f.fim} onChange={(e) => muda({ fim: e.target.value })} />}</Campo>
      </div>
      {mudouInicio && <label className="marcar"><input type="checkbox" checked={levar} onChange={(e) => setLevar(e.target.checked)} />Levar as tarefas abertas junto</label>}
      <Campo rotulo="Peso">{(i) => <select id={i} value={f.peso} onChange={(e) => muda({ peso: Number(e.target.value) })}><option value={1}>Leve</option><option value={2}>Normal</option><option value={3}>Principal</option></select>}</Campo>
      <div className="cores" role="radiogroup" aria-label="Cor">{CORES.map((c: Cor) => <label key={c} className={`cor-${c}`} title={c}><input type="radio" name="cor" aria-label={c} checked={f.cor === c} onChange={() => muda({ cor: c })} /><span aria-hidden="true">Aa</span></label>)}</div>
    </Dialogo>
  )
}
