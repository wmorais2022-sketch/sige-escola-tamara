import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import Modal from '../components/Modal.jsx'

const CATEGORY_LABELS = { matricula: 'Matrícula', propina: 'Propina', material: 'Material', outro: 'Outro' }
const STATUS_BADGE = { pendente: 'amber', parcial: 'blue', pago: 'green', cancelado: 'gray' }
const MONTHS = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']

export default function Payments({ profile }) {
  const [payments, setPayments] = useState([])
  const [students, setStudents] = useState([])
  const [enrollments, setEnrollments] = useState([])
  const [statusFilter, setStatusFilter] = useState('todos')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modal, setModal] = useState(null) // 'new' | { mode: 'pay', payment }
  const [form, setForm] = useState({ student_id: '', category: 'propina', description: '', period_month: '', amount: '', due_date: '' })
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState('numerario')
  const [saving, setSaving] = useState(false)

  const canEdit = profile?.role === 'admin' || profile?.role === 'financeiro'

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const [p, s, e] = await Promise.all([
      supabase.from('payments').select('*, students(full_name, process_number)').order('created_at', { ascending: false }),
      supabase.from('students').select('id, full_name, process_number').eq('status', 'ativo').order('full_name'),
      supabase.from('enrollments').select('id, student_id, monthly_fee, school_years(name)'),
    ])
    setPayments(p.data ?? [])
    setStudents(s.data ?? [])
    setEnrollments(e.data ?? [])
    setError(p.error || s.error || e.error ? 'Não foi possível carregar os pagamentos.' : '')
    setLoading(false)
  }

  const totals = useMemo(() => {
    let expected = 0, received = 0
    for (const p of payments) {
      if (p.status === 'cancelado') continue
      expected += Number(p.amount)
      received += Number(p.paid_amount)
    }
    return { expected, received, pending: expected - received }
  }, [payments])

  const filtered = useMemo(() => {
    if (statusFilter === 'todos') return payments
    return payments.filter((p) => p.status === statusFilter)
  }, [payments, statusFilter])

  async function handleCreate(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const { data: userData } = await supabase.auth.getUser()
    const { error: err } = await supabase.from('payments').insert({
      student_id: form.student_id,
      category: form.category,
      description: form.description || null,
      period_month: form.period_month || null,
      amount: Number(form.amount),
      due_date: form.due_date || null,
      created_by: userData?.user?.id ?? null,
    })
    setSaving(false)
    if (err) {
      setError('Não foi possível criar a cobrança: ' + err.message)
      return
    }
    setModal(null)
    load()
  }

  async function openEnrollmentsForStudent(studentId) {
    const enr = enrollments.filter((en) => en.student_id === studentId)
    if (enr.length === 1) {
      setForm((f) => ({ ...f, student_id: studentId, amount: Number(enr[0].monthly_fee) || f.amount }))
    }
  }

  async function handlePay(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const payment = modal.payment
    const newPaid = Number(payment.paid_amount) + Number(payAmount)
    const total = Number(payment.amount)
    const status = newPaid >= total ? 'pago' : newPaid > 0 ? 'parcial' : 'pendente'
    const { error: err } = await supabase.from('payments').update({
      paid_amount: newPaid,
      status,
      method: payMethod,
      paid_at: status === 'pago' ? new Date().toISOString().slice(0, 10) : payment.paid_at,
    }).eq('id', payment.id)
    setSaving(false)
    if (err) {
      setError('Não foi possível registar o pagamento: ' + err.message)
      return
    }
    setModal(null)
    load()
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Pagamentos e propinas</h1>
        {canEdit && <button className="btn" onClick={() => { setForm({ student_id: '', category: 'propina', description: '', period_month: '', amount: '', due_date: '' }); setModal('new') }}>Nova cobrança</button>}
      </div>

      {error && <div className="alert error">{error}</div>}

      <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', marginBottom: 18 }}>
        <div className="stat-card">
          <div>
            <div className="stat-value">{totals.expected.toFixed(2)} MT</div>
            <div className="stat-label">Total esperado</div>
          </div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-value" style={{ color: 'var(--green-600)' }}>{totals.received.toFixed(2)} MT</div>
            <div className="stat-label">Total recebido</div>
          </div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-value" style={{ color: 'var(--red-600)' }}>{totals.pending.toFixed(2)} MT</div>
            <div className="stat-label">Por cobrar</div>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 16 }}>
        <div style={{ marginBottom: 14 }}>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ padding: '8px 12px', border: '1px solid var(--gray-300)', borderRadius: 8 }}>
            <option value="todos">Todos os estados</option>
            <option value="pendente">Pendente</option>
            <option value="parcial">Parcial</option>
            <option value="pago">Pago</option>
            <option value="cancelado">Cancelado</option>
          </select>
        </div>

        {loading ? (
          <div className="empty">A carregar…</div>
        ) : filtered.length === 0 ? (
          <div className="empty">Sem cobranças registadas.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Aluno</th><th>Tipo</th><th>Descrição</th><th>Mês</th><th>Valor</th><th>Pago</th><th>Prazo</th><th>Estado</th>{canEdit && <th></th>}</tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.students?.full_name ?? '—'}</strong></td>
                    <td>{CATEGORY_LABELS[p.category] ?? p.category}</td>
                    <td>{p.description || '—'}</td>
                    <td>{p.period_month || '—'}</td>
                    <td>{Number(p.amount).toFixed(2)} MT</td>
                    <td>{Number(p.paid_amount).toFixed(2)} MT</td>
                    <td>{p.due_date || '—'}</td>
                    <td><span className={`badge ${STATUS_BADGE[p.status] ?? 'gray'}`}>{p.status}</span></td>
                    {canEdit && (
                      <td>
                        {p.status !== 'pago' && p.status !== 'cancelado' && (
                          <button className="btn small" onClick={() => { setPayAmount(String(Number(p.amount) - Number(p.paid_amount))); setPayMethod('numerario'); setModal({ mode: 'pay', payment: p }) }}>
                            Receber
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
        <Modal title="Nova cobrança" onClose={() => setModal(null)}>
          <form onSubmit={handleCreate}>
            <div className="field">
              <label>Aluno</label>
              <select value={form.student_id} onChange={(e) => { setForm({ ...form, student_id: e.target.value }); openEnrollmentsForStudent(e.target.value) }} required>
                <option value="">Selecionar…</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.process_number})</option>)}
              </select>
            </div>
            <div className="form-grid">
              <div className="field">
                <label>Tipo</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  <option value="propina">Propina</option>
                  <option value="matricula">Matrícula</option>
                  <option value="material">Material</option>
                  <option value="outro">Outro</option>
                </select>
              </div>
              <div className="field">
                <label>Mês de referência</label>
                <select value={form.period_month} onChange={(e) => setForm({ ...form, period_month: e.target.value })}>
                  <option value="">Nenhum</option>
                  {MONTHS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            </div>
            <div className="form-grid">
              <div className="field">
                <label>Valor (MT)</label>
                <input type="number" min={0} step={0.01} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
              </div>
              <div className="field">
                <label>Data limite</label>
                <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
              </div>
            </div>
            <div className="field">
              <label>Descrição</label>
              <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn secondary" onClick={() => setModal(null)}>Cancelar</button>
              <button type="submit" className="btn" disabled={saving}>{saving ? 'A guardar…' : 'Criar cobrança'}</button>
            </div>
          </form>
        </Modal>
      )}

      {modal?.mode === 'pay' && (
        <Modal title={`Registar pagamento — ${modal.payment.students?.full_name ?? ''}`} onClose={() => setModal(null)}>
          <form onSubmit={handlePay}>
            <div className="alert" style={{ background: 'var(--navy-50)', color: 'var(--navy-800)' }}>
              Valor total: <strong>{Number(modal.payment.amount).toFixed(2)} MT</strong> ·
              Já pago: <strong>{Number(modal.payment.paid_amount).toFixed(2)} MT</strong>
            </div>
            <div className="form-grid">
              <div className="field">
                <label>Valor recebido (MT)</label>
                <input type="number" min={0.01} step={0.01} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} required />
              </div>
              <div className="field">
                <label>Método</label>
                <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                  <option value="numerario">Numerário</option>
                  <option value="transferencia">Transferência</option>
                  <option value="cartao">Cartão</option>
                  <option value="outro">Outro</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn secondary" onClick={() => setModal(null)}>Cancelar</button>
              <button type="submit" className="btn" disabled={saving}>{saving ? 'A registar…' : 'Registar pagamento'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
