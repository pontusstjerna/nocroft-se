import { useEffect, useState } from 'react'
import { fetchMe } from '../api'
import { useAuth } from '../auth'

export default function Admin() {
  const { state } = useAuth()
  const [greeting, setGreeting] = useState(
    state.status === 'in' ? state.user.greeting : ''
  )

  // The backend picks a new greeting each time, as it always has.
  useEffect(() => {
    let current = true
    fetchMe().then(
      user => current && setGreeting(user.greeting),
      () => undefined
    )
    return () => {
      current = false
    }
  }, [])

  return (
    <div className="p-surveillance">
      <p>{greeting}</p>
    </div>
  )
}
