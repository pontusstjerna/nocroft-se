import '@fontsource/space-mono/400.css'
import '@fontsource/space-mono/700.css'
import './styles/base.css'
import './styles/header.css'
import './styles/hero.css'
import './styles/footer.css'
import './styles/pages.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no #root element')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
)
