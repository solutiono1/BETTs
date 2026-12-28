import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { FloatingClerkChat } from './components/FloatingClerkChat'
import { WalletModal } from './components/WalletModal'
import { BettsProvider } from './context/BettsContext'
import { AboutPage } from './pages/AboutPage'
import { AdminDisputesPage } from './pages/AdminDisputesPage'
import { ArenaPage } from './pages/ArenaPage'
import { CoinFlipDuelPage } from './pages/CoinFlipDuelPage'
import { CreateRoomPage } from './pages/CreateRoomPage'
import { DepositPage } from './pages/DepositPage'
import { DualCrashPage } from './pages/DualCrashPage'
import { HowItWorksPage } from './pages/HowItWorksPage'
import { KenoRoomPage } from './pages/KenoRoomPage'
import { LandingPage } from './pages/LandingPage'
import { MarketsPage } from './pages/MarketsPage'
import { MinesDuelPage } from './pages/MinesDuelPage'
import { PlinkoDuelPage } from './pages/PlinkoDuelPage'
import { PocketDicePage } from './pages/PocketDicePage'
import { ProfilePage } from './pages/ProfilePage'
import { RoomDetailPage } from './pages/RoomDetailPage'
import { XpPage } from './pages/XpPage'
import { YetiPongPage } from './pages/YetiPongPage'

export function App() {
  return (
    <BettsProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/markets" element={<MarketsPage />} />
          <Route path="/arena" element={<ArenaPage />} />
          <Route path="/arena/pocket-dice" element={<PocketDicePage />} />
          <Route path="/arena/yeti-pong" element={<YetiPongPage />} />
          <Route path="/arena/mines" element={<MinesDuelPage />} />
          <Route path="/arena/crash" element={<DualCrashPage />} />
          <Route path="/arena/keno" element={<KenoRoomPage />} />
          <Route path="/arena/coin-flip" element={<CoinFlipDuelPage />} />
          <Route path="/arena/plinko" element={<PlinkoDuelPage />} />
          <Route path="/create" element={<CreateRoomPage />} />
          <Route path="/room/:id" element={<RoomDetailPage />} />
          <Route path="/deposit" element={<DepositPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/xp" element={<XpPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/admin" element={<AdminDisputesPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <WalletModal />
        <FloatingClerkChat />
      </BrowserRouter>
    </BettsProvider>
  )
}

export default App
