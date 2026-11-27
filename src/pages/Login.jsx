import { useState } from 'react'
import { signIn } from '../lib/supabase.js'

export default function Login({ onOpenBootstrap }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await signIn(email.trim(), password)
    } catch (err) {
      setError(
        err.message?.includes('Invalid login')
          ? 'Email ou palavra-passe incorretos.'
          : err.message?.includes('Email not confirmed')
            ? 'Esta conta ainda não foi ativada. Contacte o administrador.'
            : 'Não foi possível iniciar sessão. Verifique os dados e tente novamente.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-screen">
      <div className="login-card card">
        <div className="login-brand">
          <div className="login-logo">TM</div>
          <div>
            <h1>SIGE</h1>
            <p>Escola Tâmara — Sistema Integrado de Gestão Escolar</p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {error && <div className="alert error" role="alert">{error}</div>}
          <div className="field">
            <label htmlFor="email">Email do funcionário</label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@escolatamara.ac.mz"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="password">Palavra-passe</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="A sua palavra-passe"
              required
            />
          </div>
          <button className="btn" type="submit" disabled={loading} style={{ width: '100%', justifyContent: 'center' }}>
            {loading ? 'A entrar…' : 'Entrar'}
          </button>
        </form>

        <button
          type="button"
          className="login-bootstrap-link"
          onClick={onOpenBootstrap}
        >
          Primeira utilização? Configurar administrador
        </button>
      </div>
    </div>
  )
}
