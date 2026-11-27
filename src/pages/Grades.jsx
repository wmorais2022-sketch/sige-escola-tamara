import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import Modal from '../components/Modal.jsx'

const KIND_LABELS = { mac: 'MAC', prova: 'Prova', exame: 'Exame' }
const PERIOD_LABELS = { trimestre1: '1.º Trimestre', trimestre2: '2.º Trimestre', trimestre3: '3.º Trimestre' }

export default function Grades({ profile }) {
  const [enrollments, setEnrollments] = useState([])
  const [subjects, setSubjects] = useState([])
  const [grades, setGrades] = useState([])
  const [turmaFilter, setTurmaFilter] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [periodFilter, setPeriodFilter] = useState('trimestre1')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({ enrollment_id: '', subject_id: '', period: 'trimestre1', kind: 'prova', value: '', notes: '' })
  const [saving, setSaving] = useState(false)

  const canEdit = profile?.role === 'admin' || profile?.role === 'professor'

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const [e, s, g] = await Promise.all([
      supabase.from('enrollments')
        .select('id, students(full_name, process_number), turma_id, turmas(id, name, classes(name)), school_years(name)')
        .order('id', { foreignTable: 'students', ascending: true }),
      supabase.from('subjects').select('id, name').order('name'),
      supabase.from('grades').select('*'),
    ])
    setEnrollments(e.data ?? [])
    setSubjects(s.data ?? [])
    setGrades(g.data ?? [])
    setError(e.error || s.error || g.error ? 'Não foi possível carregar os dados de notas.' : '')
    setLoading(false)
  }

  const turmaOptions = useMemo(() => {
    const map = new Map()
    for (const en of enrollments) {
      if (en.turmas) map.set(en.turmas.id, en.turmas)
    }
    return [...map.values()]
  }, [enrollments])

  const visibleEnrollments = useMemo(() => {
    if (!turmaFilter) return enrollments
    return enrollments.filter((en) => en.turma_id === turmaFilter)
  }, [enrollments, turmaFilter])

  const rows = useMemo(() => {
    return visibleEnrollments.map((en) => {
      const studentGrades = grades.filter(
        (g) => g.enrollment_id === en.id && g.period === periodFilter && (!subjectFilter || g.subject_id === subjectFilter)
      )
      const values = studentGrades.map((g) => Number(g.value))
      const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
      return { enrollment: en, grades: studentGrades, avg }
    })
  }, [visibleEnrollments, grades, periodFilter, subjectFilter])

  function openNew(enrollmentId) {
    setForm({ enrollment_id: enrollmentId, subject_id: subjectFilter || '', period: periodFilter, kind: 'prova', value: '', notes: '' })
    setModal(true)
  }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const { error: err } = await supabase.from('grades').insert({
      enrollment_id: form.enrollment_id,
      subject_id: form.subject_id,
      period: form.period,
      kind: form.kind,
      value: Number(form.value),
      notes: form.notes || null,
      recorded_by: profile?.id ?? null,
    })
    setSaving(false)
    if (err) {
      setError('Não foi possível guardar a nota: ' + err.message)
      return
    }
    setModal(null)
    load()
  }

  async function handleDelete(gradeId) {
    const { error: err } = await supabase.from('grades').delete().eq('id', gradeId)
    if (err) setError('Não foi possível apagar a nota: ' + err.message)
    else load()
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Notas e avaliações</h1>
        {canEdit && turmaFilter && <button className="btn" onClick={() => openNew(visibleEnrollments[0]?.id)}>Lançar nota</button>}
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <select value={turmaFilter} onChange={(e) => setTurmaFilter(e.target.value)} style={{ flex: 1, minWidth: 200, padding: '8px 12px', border: '1px solid var(--gray-300)', borderRadius: 8 }}>
            <option value="">Todas as turmas</option>
            {turmaOptions.map((t) => <option key={t.id} value={t.id}>{t.name} — {t.classes?.name ?? '—'}</option>)}
          </select>
          <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} style={{ padding: '8px 12px', border: '1px solid var(--gray-300)', borderRadius: 8 }}>
            <option value="">Todas as disciplinas</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)} style={{ padding: '8px 12px', border: '1px solid var(--gray-300)', borderRadius: 8 }}>
            <option value="trimestre1">1.º Trimestre</option>
            <option value="trimestre2">2.º Trimestre</option>
            <option value="trimestre3">3.º Trimestre</option>
          </select>
        </div>

        {loading ? (
          <div className="empty">A carregar…</div>
        ) : rows.length === 0 ? (
          <div className="empty">Sem alunos matriculados. Matricule alunos primeiro.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Aluno</th><th>Notas do período</th><th>Média</th>{canEdit && <th></th>}</tr>
              </thead>
              <tbody>
                {rows.map(({ enrollment, grades: gs, avg }) => (
                  <tr key={enrollment.id}>
                    <td>
                      <strong>{enrollment.students?.full_name ?? '—'}</strong>
                      <div style={{ fontSize: '0.8rem', color: 'var(--gray-500)' }}>{enrollment.students?.process_number}</div>
                    </td>
                    <td>
                      {gs.length === 0 ? <span style={{ color: 'var(--gray-500)' }}>Sem notas</span> : (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {gs.map((g) => (
                            <span key={g.id} className={`badge ${g.value >= 10 ? 'green' : 'red'}`} title={KIND_LABELS[g.kind] ?? g.kind}>
                              {Number(g.value).toFixed(1)} · {KIND_LABELS[g.kind] ?? g.kind}
                              {canEdit && (
                                <button
                                  onClick={() => handleDelete(g.id)}
                                  style={{ background: 'none', border: 'none', color: 'inherit', fontWeight: 700, marginLeft: 4, padding: 0 }}
                                  aria-label="Apagar nota"
                                >×</button>
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td><strong>{avg !== null ? avg.toFixed(1) : '—'}</strong></td>
                    {canEdit && (
                      <td>
                        <button className="btn secondary small" onClick={() => openNew(enrollment.id)}>Lançar</button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <Modal title="Lançar nota" onClose={() => setModal(null)}>
          <form onSubmit={handleSave}>
            <div className="field">
              <label>Disciplina</label>
              <select value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })} required>
                <option value="">Selecionar…</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="form-grid">
              <div className="field">
                <label>Período</label>
                <select value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })}>
                  <option value="trimestre1">1.º Trimestre</option>
                  <option value="trimestre2">2.º Trimestre</option>
                  <option value="trimestre3">3.º Trimestre</option>
                </select>
              </div>
              <div className="field">
                <label>Tipo</label>
                <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                  <option value="mac">MAC</option>
                  <option value="prova">Prova</option>
                  <option value="exame">Exame</option>
                </select>
              </div>
              <div className="field">
                <label>Nota (0–20)</label>
                <input type="number" min={0} max={20} step={0.1} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} required />
              </div>
            </div>
            <div className="field">
              <label>Aluno</label>
              <select value={form.enrollment_id} onChange={(e) => setForm({ ...form, enrollment_id: e.target.value })} required>
                {visibleEnrollments.map((en) => (
                  <option key={en.id} value={en.id}>{en.students?.full_name} ({en.students?.process_number})</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Observações</label>
              <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn secondary" onClick={() => setModal(null)}>Cancelar</button>
              <button type="submit" className="btn" disabled={saving}>{saving ? 'A guardar…' : 'Guardar nota'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
