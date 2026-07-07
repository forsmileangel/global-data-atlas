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

function RouteError() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-50 px-4">
      <div className="max-w-md rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-bold text-stone-950">頁面發生錯誤</h1>
        <p className="mt-3 text-sm leading-6 text-stone-600">
          載入這個頁面時出了問題。請重新整理，或回到首頁再試一次。
        </p>
        <a href="/" className="mt-5 inline-block rounded-full bg-brand-500 px-4 py-2 text-sm font-semibold text-white">
          回首頁
        </a>
      </div>
    </div>
  )
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    errorElement: <RouteError />,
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
