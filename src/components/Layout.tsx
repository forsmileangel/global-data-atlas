import { NavLink, Outlet, ScrollRestoration } from 'react-router-dom'
import AtlasSearch from './AtlasSearch'
import { atlas } from '../lib/atlas'
import { useBuildInfo } from '../lib/shareData'

const navItems = [
  { to: '/', label: '首頁', end: true },
  { to: '/industries', label: '產業' },
  { to: '/country/TWN', label: '國家' },
  { to: '/companies', label: '公司' },
  { to: '/about', label: '關於' },
]

export default function Layout() {
  const buildInfo = useBuildInfo()
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-full px-3 py-1.5 text-sm font-medium transition ${
      isActive ? 'bg-brand-500 text-white shadow-sm' : 'text-stone-600 hover:bg-stone-100'
    }`

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <NavLink to="/" className="mr-2 text-lg font-bold text-stone-950">
            Global Data Atlas
          </NavLink>
          <nav className="order-3 flex w-full flex-wrap gap-1 sm:order-2 sm:w-auto">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="order-2 ml-auto w-full max-w-sm sm:order-3 sm:w-72">
            <AtlasSearch />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16">
        <Outlet />
      </main>

      <footer className="border-t border-stone-200 bg-white py-8 text-sm text-stone-500">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between">
          <p>Global Data Atlas：全球產業分布、代表公司與來源註記。</p>
          <p>
            資料版本：{atlas.generated}
            {buildInfo && ` · 市佔建置：${buildInfo.generated}`}
          </p>
        </div>
      </footer>
      <ScrollRestoration />
    </div>
  )
}
