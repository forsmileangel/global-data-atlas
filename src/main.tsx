import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import './index.css'
import Layout from './components/Layout'
import Home from './pages/Home'
import Explore from './pages/Explore'
import Industry from './pages/Industry'
import Country from './pages/Country'
import Taiwan from './pages/Taiwan'
import Companies from './pages/Companies'
import About from './pages/About'

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'industries', element: <Explore /> },
      { path: 'industry/:industryId', element: <Industry /> },
      { path: 'country/:iso3', element: <Country /> },
      { path: 'companies', element: <Companies /> },
      { path: 'about', element: <About /> },
      { path: 'explore', element: <Navigate to="/industries" replace /> },
      { path: 'taiwan', element: <Taiwan /> },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
)
