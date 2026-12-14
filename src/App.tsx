import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider, RequireAuth } from './auth'
import CameraViewer from './cameras/CameraViewer'
import CamerasPage from './cameras/CamerasPage'
import CatHunter from './cathunter/CatHunter'
import Footer from './components/Footer'
import Header from './components/Header'
import Admin from './pages/Admin'
import Escape from './pages/Escape'
import Home from './pages/Home'
import Login from './pages/Login'
import Matilda from './pages/Matilda'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Header />
        <main className="o-header__content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/matilda" element={<Matilda />} />
            <Route path="/login" element={<Login />} />
            <Route element={<RequireAuth />}>
              <Route path="/admin" element={<Admin />} />
              <Route path="/cameras" element={<CamerasPage />} />
              <Route path="/cameras/:name" element={<CameraViewer />} />
              <Route path="/cathunter" element={<CatHunter />} />
              <Route path="/escape" element={<Escape />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
      </AuthProvider>
    </BrowserRouter>
  )
}
