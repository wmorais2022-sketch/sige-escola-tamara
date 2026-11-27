import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { ROLE_LABELS } from '../lib/supabase.js'
import Modal from '../components/Modal.jsx'

export default function Staff({ profile }) {
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [modal, setModal] = useState(null) // 'new' | { mode: 'reset' | 'role', member }
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', role: 'professor', password: '' })
  const [saving, setSaving] = useState(false)

  const isAdmin = profile?.role === 'admin'

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const { data, error: err } = await supabase
      .from('profiles')
      .select('*')
      .order('full_name')
    if (err) setError('Não foi possível carregar os funcionários.')
    else setStaff(data ?? [])
    setLoading(false)
  }

  async function callStaffApi(payload) {
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/manage-staff`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || `Erro ${res.status}`)
    return data
  }

  async function handleCreate(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await callStaffApi({ action: 'create', ...form })
      setModal(null)
      setForm({ full_name: '', email: '', phone: '', role: 'professor', password: '' })
      setNotice('Conta criada. O funcionário já pode iniciar sessão com o email e a palavra-passe definidos.')
      load()
    } catch (err) {
      setError('Não foi possível criar a conta: ' + err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await callStaffApi({ action: 'reset_password', user_id: modal.member.id, password: form.password })
      setModal(null)
      setNotice('Palavra-passe redefinida com sucesso.')
    } catch (err) {
      setError('Não foi possível redefinir: ' + err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleChangeRole(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await callStaffApi({ action: 'update_role', user_id: modal.member.id, role: form.role })
      setModal(null)
      setNotice('Função atualizada.')
      load()
    } catch (err) {
      setError('Não foi possível atualizar: ' + err.message)
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(member) {
    setError('')
    try {
      await callStaffApi({ action: member.active ? 'deactivate' : 'activate', user_id: member.id })
      load()
    } catch (err) {
      setError('Não foi possível alterar o estado: ' + err.message)
    }
  }

  const roleBadge = { admin: 'blue', secretaria: 'green', professor: 'gray', financeiro: 'amber' }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Professores e funcionários</h1>
        {isAdmin && <button className="btn" onClick={() => { setForm({ full_name: '', email: '', phone: '', role: 'professor', password: '' }); setModal('new') }}>Novo funcionário</button>}
      </div>

      {notice && <div className="alert success">{notice}</div>}
      {error && <div className="alert error">{error}</div>}

      <div className="card" style={{ padding: 16 }}>
        {loading ? (
          <div className="empty">A carregar…</div>
        ) : staff.length === 0 ? (
          <div className="empty">Nenhum funcionário registado.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Email</th>
                  <th>Função</th>
                  <th>Telefone</th>
                  <th>Estado</th>
                  {isAdmin && <th></th>}
                </tr>
              </thead>
              <tbody>
                {staff.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.full_name}</strong>{m.id === profile.id ? ' (você)' : ''}</td>
                    <td>{m.email}</td>
                    <td><span className={`badge ${roleBadge[m.role] ?? 'gray'}`}>{ROLE_LABELS[m.role] ?? m.role}</span></td>
                    <td>{m.phone || '—'}</td>
                    <td><span className={`badge ${m.active ? 'green' : 'red'}`}>{m.active ? 'Ativo' : 'Inativo'}</span></td>
                    {isAdmin && (
                      <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button className="btn secondary small" onClick={() => { setForm({ ...form, role: m.role }); setModal({ mode: 'role', member: m }) }}>Função</button>
                        <button className="btn secondary small" onClick={() => { setForm({ ...form, password: '' }); setModal({ mode: 'reset', member: m }) }}>Redefinir senha</button>
                        {m.id !== profile.id && (
                          <button className="btn secondary small" onClick={() => toggleActive(m)}>
                            {m.active ? 'Desativar' : 'Ativar'}
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal === 'new' && (
        <Modal title="Novo funcionário" onClose={() => setModal(null)}>
          <form onSubmit={handleCreate}>
            <div className="form-grid">
              <div className="field">
                <label>Nome completo</label>
                <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
              </div>
              <div className="field">
                <label>Email (será o utilizador de acesso)</label>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              </div>
              <div className="field">
                <label>Função</label>
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  <option value="professor">Professor</option>
                  <option value="secretaria">Secretaria</option>
                  <option value="financeiro">Financeiro</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>
              <div className="field">
                <label>Telefone</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
            </div>
            <div className="field">
              <label>Palavra-passe inicial (mínimo 6 caracteres)</label>
              <input type="text" minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn secondary" onClick={() => setModal(null)}>Cancelar</button>
              <button type="submit" className="btn" disabled={saving}>{saving ? 'A criar…' : 'Criar conta'}</button>
            </div>
          </form>
        </Modal>
      )}

      {modal?.mode === 'reset' && (
        <Modal title={`Redefinir palavra-passe — ${modal.member.full_name}`} onClose={() => setModal(null)}>
          <form onSubmit={handleResetPassword}>
            <div className="field">
              <label>Nova palavra-passe</label>
              <input type="text" minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn secondary" onClick={() => setModal(null)}>Cancelar</button>
              <button type="submit" className="btn" disabled={saving}>{saving ? 'A guardar…' : 'Redefinir'}</button>
            </div>
          </form>
        </Modal>
      )}

      {modal?.mode === 'role' && (
        <Modal title={`Alterar função — ${modal.member.full_name}`} onClose={() => setModal(null)}>
          <form onSubmit={handleChangeRole}>
            <div className="field">
              <label>Função</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="professor">Professor</option>
                <option value="secretaria">Secretaria</option>
                <option value="financeiro">Financeiro</option>
                <option value="admin">Administrador</option>
              </select>
            </div>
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
