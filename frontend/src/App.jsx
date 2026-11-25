import { Route, Routes } from 'react-router-dom'

import Inicio from './components/Inicio.jsx'
import Layout from './components/Layout.jsx'
import RutaProtegida from './components/RutaProtegida.jsx'
import SoloConPermiso from './components/SoloConPermiso.jsx'
import SoloSinSesion from './components/SoloSinSesion.jsx'
import BusquedaPage from './pages/BusquedaPage.jsx'
import EspaciosPage from './pages/EspaciosPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import MisReservasPage from './pages/MisReservasPage.jsx'
import ModificarReservaPage from './pages/ModificarReservaPage.jsx'
import NoEncontradaPage from './pages/NoEncontradaPage.jsx'
import RecuperarPasswordPage from './pages/RecuperarPasswordPage.jsx'
import RegistroPage from './pages/RegistroPage.jsx'
import ReservaPage from './pages/ReservaPage.jsx'
import RestablecerPasswordPage from './pages/RestablecerPasswordPage.jsx'
import UsuariosPage from './pages/UsuariosPage.jsx'
import VerificarMailPage from './pages/VerificarMailPage.jsx'

// Una ruta por pantalla. Las pantallas nuevas se agregan acá:
// las que necesitan sesión, dentro de <RutaProtegida>.
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route element={<SoloSinSesion />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="registro" element={<RegistroPage />} />
        </Route>
        {/* Se abren desde los links de los mails, con o sin sesión */}
        <Route path="verificar-mail" element={<VerificarMailPage />} />
        <Route path="recuperar-password" element={<RecuperarPasswordPage />} />
        <Route path="restablecer-password" element={<RestablecerPasswordPage />} />

        <Route element={<RutaProtegida />}>
          {/* La primera pantalla después de entrar: la búsqueda, o las reservas para el admin (HU-01) */}
          <Route index element={<Inicio />} />
          {/* Buscar y reservar, solo para los roles que reservan (el admin no) */}
          <Route element={<SoloConPermiso permiso="hace_reservas" />}>
            <Route path="buscar" element={<BusquedaPage />} />
            <Route path="reservar/:espacioId" element={<ReservaPage />} />
          </Route>
          <Route path="mis-reservas" element={<MisReservasPage />} />
          <Route path="mis-reservas/:reservaId/modificar" element={<ModificarReservaPage />} />
          <Route path="usuarios" element={<UsuariosPage />} />
          <Route path="espacios" element={<EspaciosPage />} />
        </Route>
        <Route path="*" element={<NoEncontradaPage />} />
      </Route>
    </Routes>
  )
}
