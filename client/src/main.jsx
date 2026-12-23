import { SocketProvider } from './context/SocketContext'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import AuthPage from './pages/AuthPage'
import Dashboard from './pages/Dashboard'
import './style.css'

function App() {
  const { user } = useAuth()
  const home = <Navigate replace to={user ? '/' + user.role : '/login'} />
  return <Routes>
    {['login','register'].map(path => <Route key={path} path={'/' + path}
      element={user ? home : <AuthPage key={path} register={path === 'register'} />} />)}
    {['customer','worker','admin'].map(role => <Route key={role} path={'/' + role}
      element={<ProtectedRoute roles={[role]}><Dashboard /></ProtectedRoute>} />)}
    <Route path="*" element={home} />
  </Routes>
}
createRoot(document.getElementById('root')).render(<BrowserRouter><AuthProvider><SocketProvider><App /></SocketProvider></AuthProvider></BrowserRouter>)
