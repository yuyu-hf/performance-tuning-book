import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth'
import { Layout } from './components/Layout'
import { ChargePage } from './pages/ChargePage'
import { GachaDetailPage } from './pages/GachaDetailPage'
import { GachaListPage } from './pages/GachaListPage'
import { HistoriesPage } from './pages/HistoriesPage'
import { ProfilePage } from './pages/ProfilePage'
import { SignupPage } from './pages/SignupPage'
import { ResultsPage } from './pages/ResultsPage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<GachaListPage />} />
            <Route path="/gachas/:id" element={<GachaDetailPage />} />
            <Route path="/results" element={<ResultsPage />} />
            <Route path="/coin_histories" element={<HistoriesPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/charge" element={<ChargePage />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AuthProvider>
  )
}
