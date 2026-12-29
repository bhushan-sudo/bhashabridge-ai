import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AppLayout from './components/layout/AppLayout.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Translator from './pages/Translator.jsx';
import VoiceTranslator from './pages/VoiceTranslator.jsx';
import Assistant from './pages/Assistant.jsx';
import HistoryPage from './pages/History.jsx';
import SavedPhrases from './pages/SavedPhrases.jsx';
import Settings from './pages/Settings.jsx';
import Profile from './pages/Profile.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* public */}
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* the signed-in app: ProtectedRoute redirects to /login without a session */}
        <Route element={<ProtectedRoute />}>
          <Route path="/app" element={<AppLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="translate" element={<Translator />} />
            <Route path="voice" element={<VoiceTranslator />} />
            <Route path="assistant" element={<Assistant />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="phrases" element={<SavedPhrases />} />
            <Route path="settings" element={<Settings />} />
            <Route path="profile" element={<Profile />} />
          </Route>
        </Route>

        {/* temporary public translator preview (no login required) */}
        <Route
          path="/translate"
          element={(
            <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
              <Translator />
            </main>
          )}
        />
        <Route path="/voice" element={<Navigate to="/app/voice" replace />} />
        <Route path="/profile" element={<Navigate to="/app/profile" replace />} />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </AuthProvider>
  );
}
