import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { useAuth } from '../auth'

export default function Header() {
  const { state, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const loggedIn = state.status === 'in'
  const close = () => setOpen(false)

  const item = (to: string, label: string) => (
    <NavLink className={() => 'o-header__item'} to={to} onClick={close}>
      {label}
    </NavLink>
  )

  return (
    <nav className={open ? 'o-header o-header__open' : 'o-header'}>
      <button
        className="o-header__trigger"
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span></span>
      </button>
      {item('/', 'Home')}
      {loggedIn && item('/matilda', 'Matildas test')}
      {loggedIn && item('/admin', 'Admin')}
      {loggedIn && item('/cameras', 'Cameras')}
      {loggedIn && item('/cathunter', 'KattJäger')}
      {state.status === 'out' && item('/login', 'Login')}
      {loggedIn && (
        <a
          className="o-header__item"
          href="/"
          onClick={event => {
            event.preventDefault()
            close()
            void logout().then(() => navigate('/'))
          }}
        >
          Logout
        </a>
      )}
    </nav>
  )
}
