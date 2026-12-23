import { useEffect, useState } from 'react'
import { CANAIS, SITUACOES, TIPOS, aberta, type Canal, type Situacao, type Tarefa, type Tipo } from '../../core/tipos.ts'
import { diaCurto, mudou, semanaCurta, useBase, type TarefaAberta } from '../comum.tsx'
import { api } from '../kit/api.ts'
import { Botao, Campo, Dialogo, avisar, tentar } from '../kit/ui.tsx'

type Rascunho = Omit<Tarefa, 'id' | 'versao' | 'rolagens' | 'situacao' | 'feitaEm' | 'minutos'> & { horas: string }
const IMPACTOS = ['Mínimo', 'Baixo', 'Médio', 'Alto', 'Máximo']

export function FormTarefa({ id, inicial, aoFechar }: { id?: number; inicial?: Partial<Tarefa>; aoFechar: () => void }) {
  const { base } = useBase()
  const [t, setT] = useState<TarefaAberta | null>(null)
  const [f, setF] = useState<Rascunho | null>(null)
  const preencher = (x: Partial<Tarefa>) => setF({
    titulo: x.titulo ?? '', tipo: x.tipo ?? 'arte', canal: x.canal ?? 'redes', pessoaId: x.pessoaId ?? null, campanhaId: x.campanhaId ?? null, dia: x.dia ?? base.hoje,
    prazo: x.prazo ?? null, horas: String((x.minutos ?? 120) / 60).replace('.', ','), impacto: x.impacto ?? 3, fixa: x.fixa ?? false, nota: x.nota ?? '',
  })
  useEffect(() => {
    if (!id) { preencher(inicial ?? {}); return }
    api<TarefaAberta>(`/api/tarefas/${id}`).then((x) => { setT(x); preencher(x) }, (e: Error) => { avisar(e.message, 'ruim'); aoFechar() })
    // Só ao abrir: recarregar depois apagaria o que está sendo digitado.
  }, [])
  if (!f || (id && !t)) return null
  const muda = <K extends keyof Rascunho>(k: K) => (v: Rascunho[K]) => setF({ ...f, [k]: v })
  const minutos = Math.round(Number(f.horas.replace(',', '.')) * 60)

  const salvar = async () => {
    const { horas: _, ...resto } = f
    const corpo = { ...resto, minutos, ...(t && { versao: t.versao }) }
    const ok = await tentar(async () => {
      const r = await api<{ alertas: string[] }>(id ? `/api/tarefas/${id}` : '/api/tarefas', id ? 'PUT' : 'POST', corpo)
      avisar(['Salvo', ...r.alertas].join('. '), r.alertas.length ? 'aviso' : 'bom')
    })
    void mudou()
    if (ok) aoFechar()
  }
  const situar = async (situacao: Situacao) => {
    await tentar(async () => {
      const r = await api<{ tarefa: Tarefa }>(`/api/tarefas/${id}/situacao`, 'POST', { situacao, versao: t!.versao })
      if (r.tarefa.dia !== t!.dia) setF({ ...f, dia: r.tarefa.dia })
      setT({ ...t!, ...r.tarefa })
    })
    void mudou()
  }
  const apagar = async () => { if (await tentar(() => api(`/api/tarefas/${id}`, 'DELETE'), 'Apagada')) { void mudou(); aoFechar() } }
  return (
    <Dialogo rotulo={t ? 'Tarefa' : 'Nova tarefa'} titulo={f.titulo.trim() || undefined} cor={f.campanhaId ? `cor-${base.campanhas.find((c) => c.id === f.campanhaId)?.cor}` : ''} aoFechar={aoFechar} pe={<>
      {t && !t.rolagens && t.situacao !== 'feita' && <Botao tipo="perigo" onClick={apagar}>Apagar</Botao>}<span className="cresce" />
      <Botao tipo="primario" disabled={!f.titulo.trim() || !f.dia || !(minutos >= 15)} onClick={salvar}>Salvar</Botao></>}>
      {t && <div className="segmentos" role="group" aria-label="Situação">{Object.entries(SITUACOES).map(([k, v]) => <button type="button" key={k} aria-pressed={t.situacao === k} onClick={() => situar(k as Situacao)}>{v}</button>)}</div>}
      <Campo rotulo="Título">{(i) => <input id={i} autoFocus={!t} maxLength={120} value={f.titulo} onChange={(e) => muda('titulo')(e.target.value)} />}</Campo>
      <div className="par">
        <Campo rotulo="Tipo">{(i) => <select id={i} value={f.tipo} onChange={(e) => muda('tipo')(e.target.value as Tipo)}>{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}</Campo>
        <Campo rotulo="Canal">{(i) => <select id={i} value={f.canal} onChange={(e) => muda('canal')(e.target.value as Canal)}>{Object.entries(CANAIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}</Campo>
        <Campo rotulo="Responsável">{(i) => <select id={i} value={f.pessoaId ?? ''} onChange={(e) => muda('pessoaId')(Number(e.target.value) || null)}><option value="">Ninguém</option>{base.pessoas.filter((p) => p.ativa || p.id === f.pessoaId).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>}</Campo>
        <Campo rotulo="Campanha">{(i) => <select id={i} value={f.campanhaId ?? ''} onChange={(e) => muda('campanhaId')(Number(e.target.value) || null)}><option value="">Nenhuma</option>{base.campanhas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>}</Campo>
        <Campo rotulo="Dia">{(i) => <input id={i} type="date" value={f.dia} disabled={!!t && !aberta(t)} onChange={(e) => muda('dia')(e.target.value)} />}</Campo>
        <Campo rotulo="Prazo">{(i) => <input id={i} type="date" value={f.prazo ?? ''} onChange={(e) => muda('prazo')(e.target.value || null)} />}</Campo>
        <Campo rotulo="Horas">{(i) => <input id={i} inputMode="decimal" value={f.horas} onChange={(e) => muda('horas')(e.target.value)} />}</Campo>
        <Campo rotulo="Impacto">{(i) => <select id={i} value={f.impacto} onChange={(e) => muda('impacto')(Number(e.target.value))}>{IMPACTOS.map((n, k) => <option key={n} value={k + 1}>{n}</option>)}</select>}</Campo>
      </div>
      <label className="marcar"><input type="checkbox" checked={f.fixa} onChange={(e) => muda('fixa')(e.target.checked)} />Data fixa, não rola</label>
      <Campo rotulo="Nota">{(i) => <textarea id={i} rows={2} maxLength={2000} value={f.nota} onChange={(e) => muda('nota')(e.target.value)} />}</Campo>
      {t && t.historico.length > 0 && <div className="historico"><h3>Rolou {t.historico.length} {t.historico.length === 1 ? 'vez' : 'vezes'}</h3><ol>{t.historico.map((h) => <li key={h.deSemana}>{semanaCurta(h.deSemana)} <span>{diaCurto(h.deDia)} a {diaCurto(h.paraDia)}</span></li>)}</ol></div>}
    </Dialogo>
  )
}
