import { useEffect, useMemo, useState } from 'react'
import { supabase, SCHOOL_ID } from '../lib/supabase.js'
import Modal from '../components/Modal.jsx'

const EMPTY = { full_name: '', gender: 'F', birth_date: '', guardian_name: '', guardian_phone: '', address: '', status: 'ativo' }

export default function Students() {
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('todos')
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const { data, error: err } = await supabase
      .from('students')
      .select('*')
      .order('full_name')
    if (err) setError('Não foi possível carregar os alunos.')
    else setStudents(data ?? [])
    setLoading(false)
  }

  function openNew() {
    setForm(EMPTY)
    setEditing('new')
  }

  function openEdit(s) {
    setForm({
      full_name: s.full_name ?? '',
      gender: s.gender ?? 'F',
      birth_date: s.birth_date ?? '',
      guardian_name: s.guardian_name ?? '',
      guardian_phone: s.guardian_phone ?? '',
      address: s.address ?? '',
      status: s.status ?? 'ativo',
    })
    setEditing(s.id)
  }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const payload = { ...form, school_id: SCHOOL_ID }
    const query = editing === 'new'
      ? supabase.from('students').insert(payload)
      : supabase.from('students').update(payload).eq('id', editing)
    const { error: err } = await query
    setSaving(false)
    if (err) {
      setError('Não foi possível guardar: ' + err.message)
      return
    }
    setEditing(null)
    load()
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return students.filter((s) => {
      const matchQ = !q || s.full_name.toLowerCase().includes(q) || (s.process_number ?? '').toLowerCase().includes(q)
      const matchStatus = statusFilter === 'todos' || s.status === statusFilter
      return matchQ && matchStatus
    })
  }, [students, search, statusFilter])

  const statusBadge = { ativo: 'green', inativo: 'gray', transferido: 'amber' }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Alunos</h1>
        <button className="btn" onClick={openNew}>Novo aluno</button>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <input
            placeholder="Pesquisar por nome ou número de processo…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, minWidth: 220, padding: '8px 12px', border: '1px solid var(--gray-300)', borderRadius: 8 }}
          />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ padding: '8px 12px', border: '1px solid var(--gray-300)', borderRadius: 8 }}>
            <option value="todos">Todos os estados</option>
            <option value="ativo">Ativo</option>
            <option value="inativo">Inativo</option>
            <option value="transferido">Transferido</option>
          </select>
        </div>

        {loading ? (
          <div className="empty">A carregar…</div>
        ) : filtered.length === 0 ? (
          <div className="empty">Nenhum aluno encontrado. Clique em “Novo aluno” para registar o primeiro.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nº processo</th>
                  <th>Nome</th>
                  <th>Sexo</th>
                  <th>Encarregado</th>
                  <th>Contacto</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.process_number}</strong></td>
                    <td>{s.full_name}</td>
                    <td>{s.gender === 'M' ? 'M' : 'F'}</td>
                    <td>{s.guardian_name || '—'}</td>
                    <td>{s.guardian_phone || '—'}</td>
                    <td><span className={`badge ${statusBadge[s.status] ?? 'gray'}`}>{s.status}</span></td>
                    <td><button className="btn secondary small" onClick={() => openEdit(s)}>Editar</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <Modal title={editing === 'new' ? 'Novo aluno' : 'Editar aluno'} onClose={() => setEditing(null)}>
          <form onSubmit={handleSave}>
            <div className="form-grid">
              <div className="field">
                <label>Nome completo</label>
                <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
              </div>
              <div className="field">
                <label>Sexo</label>
                <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option value="F">Feminino</option>
                  <option value="M">Masculino</option>
                </select>
              </div>
              <div className="field">
                <label>Data de nascimento</label>
                <input type="date" value={form.birth_date} onChange={(e) => setForm({ ...form, birth_date: e.target.value })} />
              </div>
              <div className="field">
                <label>Encarregado de educação</label>
                <input value={form.guardian_name} onChange={(e) => setForm({ ...form, guardian_name: e.target.value })} />
              </div>
              <div className="field">
                <label>Contacto do encarregado</label>
                <input value={form.guardian_phone} onChange={(e) => setForm({ ...form, guardian_phone: e.target.value })} />
              </div>
              <div className="field">
                <label>Estado</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="ativo">Ativo</option>
                  <option value="inativo">Inativo</option>
                  <option value="transferido">Transferido</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label>Morada</label>
              <textarea rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn secondary" onClick={() => setEditing(null)}>Cancelar</button>
              <button type="submit" className="btn" disabled={saving}>{saving ? 'A guardar…' : 'Guardar'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
