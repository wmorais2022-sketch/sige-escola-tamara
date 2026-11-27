import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import Modal from '../components/Modal.jsx'

export default function Enrollments() {
  const [enrollments, setEnrollments] = useState([])
  const [students, setStudents] = useState([])
  const [turmas, setTurmas] = useState([])
  const [years, setYears] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({ student_id: '', turma_id: '', school_year_id: '', monthly_fee: 0 })
  const [saving, setSaving] = useState(false)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const [e, s, t, y] = await Promise.all([
      supabase.from('enrollments')
        .select('*, students(full_name, process_number), turmas(name, classes(name)), school_years(name)')
        .order('enrolled_at', { ascending: false }),
      supabase.from('students').select('id, full_name, process_number').eq('status', 'ativo').order('full_name'),
      supabase.from('turmas').select('id, name, classes(name), school_years(name), school_year_id'),
      supabase.from('school_years').select('id, name').order('name', { ascending: false }),
    ])
    setEnrollments(e.data ?? [])
    setStudents(s.data ?? [])
    setTurmas(t.data ?? [])
    setYears(y.data ?? [])
    setError(e.error || s.error || t.error || y.error ? 'Não foi possível carregar alguns dados.' : '')
    setLoading(false)
  }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    setError('')

    const selectedTurma = turmas.find((t) => t.id === form.turma_id)
    const yearId = form.school_year_id || selectedTurma?.school_year_id

    const { data: userData } = await supabase.auth.getUser()
    const { data: profileRow } = await supabase
      .from('profiles')
      .select('school_id')
      .eq('id', userData?.user?.id)
      .maybeSingle()

    const { error: err } = await supabase.from('enrollments').insert({
      student_id: form.student_id,
      turma_id: form.turma_id || null,
      school_year_id: yearId,
      monthly_fee: Number(form.monthly_fee) || 0,
      school_id: profileRow?.school_id,
    })

    setSaving(false)
    if (err) {
      setError('Não foi possível guardar a matrícula: ' + err.message)
      return
    }
    setModal(null)
    load()
  }

  const statusBadge = { ativa: 'green', concluida: 'blue', cancelada: 'red', transferida: 'amber' }

  const filtered = enrollments

  return (
    <div className="page">
      <div className="page-header">
        <h1>Matrículas</h1>
        <button className="btn" onClick={() => { setForm({ student_id: '', turma_id: '', school_year_id: '', monthly_fee: 0 }); setModal(true) }}>Nova matrícula</button>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card" style={{ padding: 16 }}>
        {loading ? (
          <div className="empty">A carregar…</div>
        ) : filtered.length === 0 ? (
          <div className="empty">Sem matrículas registadas. Crie turmas e anos letivos antes de matricular.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Aluno</th><th>Nº processo</th><th>Turma</th><th>Ano letivo</th><th>Data</th><th>Mensalidade</th><th>Estado</th></tr>
              </thead>
              <tbody>
                {filtered.map((en) => (
                  <tr key={en.id}>
                    <td><strong>{en.students?.full_name ?? '—'}</strong></td>
                    <td>{en.students?.process_number ?? '—'}</td>
                    <td>{en.turmas ? `${en.turmas.name} (${en.turmas.classes?.name ?? '—'})` : 'Sem turma'}</td>
                    <td>{en.school_years?.name ?? '—'}</td>
                    <td>{en.enrolled_at}</td>
                    <td>{Number(en.monthly_fee).toFixed(2)} MT</td>
                    <td><span className={`badge ${statusBadge[en.status] ?? 'gray'}`}>{en.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <Modal title="Nova matrícula" onClose={() => setModal(null)}>
          <form onSubmit={handleSave}>
            <div className="field">
              <label>Aluno</label>
              <select value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })} required>
                <option value="">Selecionar…</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.process_number})</option>)}
              </select>
            </div>
            <div className="field">
              <label>Turma</label>
              <select value={form.turma_id} onChange={(e) => setForm({ ...form, turma_id: e.target.value })} required>
                <option value="">Selecionar…</option>
                {turmas.map((t) => <option key={t.id} value={t.id}>{t.name} — {t.classes?.name ?? '—'} ({t.school_years?.name ?? '—'})</option>)}
              </select>
            </div>
            <div className="field">
              <label>Ano letivo</label>
              <select value={form.school_year_id} onChange={(e) => setForm({ ...form, school_year_id: e.target.value })}>
                <option value="">Automático (da turma)</option>
                {years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Mensalidade (MT)</label>
              <input type="number" min={0} step={0.01} value={form.monthly_fee} onChange={(e) => setForm({ ...form, monthly_fee: e.target.value })} />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn secondary" onClick={() => setModal(null)}>Cancelar</button>
              <button type="submit" className="btn" disabled={saving}>{saving ? 'A guardar…' : 'Matricular'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
