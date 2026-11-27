import { useState } from 'react'

export default function Modal({ title, onClose, children }) {
  const [rendered] = useState(true)
  if (!rendered) return null
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  )
}
