import { useState } from 'react'
import { Link } from 'react-router'
import Symmetry from './Symmetry'

const IMAGES = Object.values(
  import.meta.glob<string>('../assets/heros/*.jpg', {
    eager: true,
    import: 'default',
  })
)

export default function Hero() {
  // Picked once per visit, so it does not change while the page is open.
  const [image] = useState(
    () => IMAGES[Math.floor(Math.random() * IMAGES.length)]
  )

  return (
    <div className="o-hero">
      <div
        className="o-hero__img"
        style={{ backgroundImage: `url(${image})` }}
      ></div>
      <Symmetry strokeWidth={3} />
      <h1 className="o-hero__title">
        <Link to="/">nocroft.se</Link>
      </h1>
    </div>
  )
}
