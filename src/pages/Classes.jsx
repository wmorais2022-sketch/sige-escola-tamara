import { useEffect, useState } from 'react'
import { supabase, SCHOOL_ID } from '../lib/supabase.js'
import Modal from '../components/Modal.jsx'

export default function Classes() {
  const [years, setYears] = useState([])
  const [classes, setClasses] = useState([])
  const [subjects, setSubjects] = useState([])
  const [teachers, setTeachers] = useState([])
  const [turmas, setTurmas] = useState([])
  const [assignments, setAssignments] = useState([])
  const [activeTab, setActiveTab] = useState('turmas')
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const [y, c, s, t, tur, a] = await Promise.all([
      supabase.from('school_years').select('*').order('name', { ascending: false }),
      supabase.from('classes').select('*').order('level'),
      supabase.from('subjects').select('*').order('name'),
      supabase.from('profiles').select('id, full_name, role').eq('role', 'professor').order('full_name'),
      supabase.from('turmas').select('*, classes(name), school_years(name), profiles(full_name)').order('name'),
      supabase.from('teacher_subjects').select('*, profiles(full_name), subjects(name), turmas(name)'),
    ])
    setYears(y.data ?? [])
    setClasses(c.data ?? [])
    setSubjects(s.data ?? [])
    setTeachers(t.data ?? [])
    setTurmas(tur.data ?? [])
    setAssignments(a.data ?? [])
    setError(y.error || c.error || s.error || t.error || tur.error || a.error ? 'Não foi possível carregar alguns dados.' : '')
    setLoading(false)
  }

  function openNew(kind) {
    setError('')
    if (kind === 'year') setForm({ name: '', start_date: '', end_date: '' })
    if (kind === 'class') setForm({ name: '', level: '' })
    if (kind === 'subject') setForm({ name: '', code: '' })
    if (kind === 'turma') setForm({ name: '', class_id: '', school_year_id: '', main_teacher_id: '', capacity: 40 })
    if (kind === 'assignment') setForm({ teacher_id: '', subject_id: '', turma_id: '' })
    setModal(kind)
  }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    setError('')

    let err = null
    if (modal === 'year') {
      const { name, start_date, end_date } = form
      ;({ error: err } = await supabase.from('school_years').insert({ name, start_date: start_date || null, end_date: end_date || null }))
    } else if (modal === 'class') {
      ;({ error: err } = await supabase.from('classes').insert({ name: form.name, level: form.level ? Number(form.level) : null, school_id: SCHOOL_ID }))
    } else if (modal === 'subject') {
      ;({ error: err } = await supabase.from('subjects').insert({ name: form.name, code: form.code || null, school_id: SCHOOL_ID }))
    } else if (modal === 'turma') {
      ;({ error: err } = await supabase.from('turmas').insert({
        name: form.name,
        class_id: form.class_id,
        school_year_id: form.school_year_id,
        main_teacher_id: form.main_teacher_id || null,
        capacity: Number(form.capacity) || 40,
        school_id: SCHOOL_ID,
      }))
    } else if (modal === 'assignment') {
      ;({ error: err } = await supabase.from('teacher_subjects').insert({
        teacher_id: form.teacher_id,
        subject_id: form.subject_id,
        turma_id: form.turma_id,
      }))
    }

    setSaving(false)
    if (err) {
      setError('Não foi possível guardar: ' + err.message)
      return
    }
    setModal(null)
    load()
  }

  const titles = { year: 'Novo ano letivo', class: 'Nova classe', subject: 'Nova disciplina', turma: 'Nova turma', assignment: 'Atribuir disciplina a professor' }

  if (loading) return <div className="page"><div className="empty">A carregar…</div></div>

  return (
    <div className="page">
      <div className="page-header">
        <h1>Turmas e disciplinas</h1>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {activeTab === 'turmas' && <button className="btn" onClick={() => openNew('turma')}>Nova turma</button>}
          {activeTab === 'turmas' && <button className="btn secondary" onClick={() => openNew('assignment')}>Atribuir disciplina</button>}
          {activeTab === 'disciplinas' && <button className="btn" onClick={() => openNew('subject')}>Nova disciplina</button>}
          {activeTab === 'estrutura' && <button className="btn" onClick={() => openNew('class')}>Nova classe</button>}
          {activeTab === 'estrutura' && <button className="btn secondary" onClick={() => openNew('year')}>Novo ano letivo</button>}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {[['turmas', 'Turmas'], ['disciplinas', 'Disciplinas'], ['estrutura', 'Classes e anos letivos']].map(([key, label]) => (
          <button
            key={key}
            className={activeTab === key ? 'btn small' : 'btn secondary small'}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <div className="alert error">{error}</div>}

      {activeTab === 'turmas' && (
        <div className="card" style={{ padding: 16 }}>
          {turmas.length === 0 ? (
            <div className="empty">Sem turmas. Crie primeiro um ano letivo e uma classe, depois a turma.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Turma</th><th>Classe</th><th>Ano letivo</th><th>Professor principal</th><th>Lotação</th><th>Atribuições</th></tr>
                </thead>
                <tbody>
                  {turmas.map((t) => (
                    <tr key={t.id}>
                      <td><strong>{t.name}</strong></td>
                      <td>{t.classes?.name ?? '—'}</td>
                      <td>{t.school_years?.name ?? '—'}</td>
                      <td>{t.profiles?.full_name ?? '—'}</td>
                      <td>{t.capacity}</td>
                      <td>{assignments.filter((a) => a.turma_id === t.id).length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'disciplinas' && (
        <div className="card" style={{ padding: 16 }}>
          {subjects.length === 0 ? (
            <div className="empty">Sem disciplinas registadas.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Disciplina</th><th>Código</th></tr></thead>
                <tbody>
                  {subjects.map((s) => (
                    <tr key={s.id}><td><strong>{s.name}</strong></td><td>{s.code || '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'estrutura' && (
        <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
          <div className="card" style={{ padding: 16 }}>
            <h3 style={{ marginBottom: 10 }}>Anos letivos</h3>
            {years.length === 0 ? <div className="empty">Nenhum ano letivo.</div> : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Ano</th><th>Início</th><th>Fim</th><th>Ativo</th></tr></thead>
                  <tbody>
                    {years.map((y) => (
                      <tr key={y.id}>
                        <td><strong>{y.name}</strong></td>
                        <td>{y.start_date || '—'}</td>
                        <td>{y.end_date || '—'}</td>
                        <td><span className={`badge ${y.active ? 'green' : 'gray'}`}>{y.active ? 'Sim' : 'Não'}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div className="card" style={{ padding: 16 }}>
            <h3 style={{ marginBottom: 10 }}>Classes</h3>
            {classes.length === 0 ? <div className="empty">Nenhuma classe.</div> : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Classe</th><th>Nível</th></tr></thead>
                  <tbody>
                    {classes.map((c) => (
                      <tr key={c.id}><td><strong>{c.name}</strong></td><td>{c.level ?? '—'}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {modal && (
        <Modal title={titles[modal]} onClose={() => setModal(null)}>
          <form onSubmit={handleSave}>
            {modal === 'year' && (
              <>
                <div className="field"><label>Designação (ex.: 2026)</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
                <div className="form-grid">
                  <div className="field"><label>Início</label><input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
                  <div className="field"><label>Fim</label><input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></div>
                </div>
              </>
            )}
            {modal === 'class' && (
              <div className="form-grid">
                <div className="field"><label>Nome da classe (ex.: 7.ª classe)</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
                <div className="field"><label>Nível (número)</label><input type="number" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} /></div>
              </div>
            )}
            {modal === 'subject' && (
              <div className="form-grid">
                <div className="field"><label>Nome da disciplina</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
                <div className="field"><label>Código</label><input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
              </div>
            )}
            {modal === 'turma' && (
              <>
                <div className="form-grid">
                  <div className="field"><label>Nome da turma (ex.: A)</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
                  <div className="field"><label>Lotação</label><input type="number" min={1} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
                </div>
                <div className="field">
                  <label>Classe</label>
                  <select value={form.class_id} onChange={(e) => setForm({ ...form, class_id: e.target.value })} required>
                    <option value="">Selecionar…</option>
                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Ano letivo</label>
                  <select value={form.school_year_id} onChange={(e) => setForm({ ...form, school_year_id: e.target.value })} required>
                    <option value="">Selecionar…</option>
                    {years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Professor principal</label>
                  <select value={form.main_teacher_id} onChange={(e) => setForm({ ...form, main_teacher_id: e.target.value })}>
                    <option value="">Nenhum</option>
                    {teachers.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
                  </select>
                </div>
              </>
            )}
            {modal === 'assignment' && (
              <>
                <div className="field">
                  <label>Professor</label>
                  <select value={form.teacher_id} onChange={(e) => setForm({ ...form, teacher_id: e.target.value })} required>
                    <option value="">Selecionar…</option>
                    {teachers.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Disciplina</label>
                  <select value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })} required>
                    <option value="">Selecionar…</option>
                    {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Turma</label>
                  <select value={form.turma_id} onChange={(e) => setForm({ ...form, turma_id: e.target.value })} required>
                    <option value="">Selecionar…</option>
                    {turmas.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.classes?.name ?? '—'} · {t.school_years?.name ?? '—'})</option>)}
                  </select>
                </div>
              </>
            )}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn secondary" onClick={() => setModal(null)}>Cancelar</button>
              <button type="submit" className="btn" disabled={saving}>{saving ? 'A guardar…' : 'Guardar'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
