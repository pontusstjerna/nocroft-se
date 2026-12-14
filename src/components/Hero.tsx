import { Link } from 'react-router'
import Symmetry from './Symmetry'

export default function Hero() {
  return (
    <div className="o-hero">
      <Symmetry />
      <h1 className="o-hero__title">
        <Link to="/">nocroft.se</Link>
      </h1>
    </div>
  )
}
