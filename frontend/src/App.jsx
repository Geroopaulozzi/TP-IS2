import { Route, Routes } from 'react-router-dom'

import Layout from './components/Layout.jsx'
import BusquedaPage from './pages/BusquedaPage.jsx'
import InicioPage from './pages/InicioPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import NoEncontradaPage from './pages/NoEncontradaPage.jsx'

// Una ruta por pantalla. Las pantallas nuevas se agregan acá.
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<InicioPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="buscar" element={<BusquedaPage />} />
        <Route path="*" element={<NoEncontradaPage />} />
      </Route>
    </Routes>
  )
}
