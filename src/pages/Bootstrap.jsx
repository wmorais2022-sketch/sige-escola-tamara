import { useState } from 'react'

export default function Bootstrap({ onDone }) {
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '' })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/manage-staff`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'bootstrap', ...form }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || `Erro ${res.status}`)
      setSuccess(true)
    } catch (err) {
      setError(err.message === 'A configuração inicial já foi efetuada.'
        ? err.message
        : 'Não foi possível criar a conta: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="login-screen">
        <div className="login-card card">
          <div className="alert success">
            Conta de administrador criada com sucesso. Já pode iniciar sessão com o email e a
            palavra-passe definidos.
          </div>
          <button className="btn" style={{ width: '100%', justifyContent: 'center' }} onClick={onDone}>
            Ir para o início de sessão
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="login-screen">
      <div className="login-card card">
        <div className="login-brand">
          <div className="login-logo">TM</div>
          <div>
            <h1>Configuração inicial</h1>
            <p>Criação da primeira conta de administrador da Escola Tâmara</p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {error && <div className="alert error" role="alert">{error}</div>}
          <div className="field">
            <label htmlFor="b-name">Nome completo</label>
            <input id="b-name" value={form.full_name} onChange={(e) => update('full_name', e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="b-email">Email</label>
            <input id="b-email" type="email" value={form.email} onChange={(e) => update('email', e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="b-phone">Telefone (opcional)</label>
            <input id="b-phone" value={form.phone} onChange={(e) => update('phone', e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="b-pass">Palavra-passe (mínimo 6 caracteres)</label>
            <input id="b-pass" type="password" minLength={6} value={form.password} onChange={(e) => update('password', e.target.value)} required />
          </div>
          <button className="btn" type="submit" disabled={loading} style={{ width: '100%', justifyContent: 'center' }}>
            {loading ? 'A criar conta…' : 'Criar conta de administrador'}
          </button>
          <button type="button" className="login-bootstrap-link" onClick={onDone}>
            Voltar ao início de sessão
          </button>
        </form>
      </div>
    </div>
  )
}
