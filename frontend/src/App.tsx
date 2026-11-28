import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./contexts/AuthContext";
import { Logo } from "./components/Logo";
import { Footer } from "./components/Footer";
import { LoginPage } from "./pages/LoginPage";
import { SetupPage } from "./pages/SetupPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ReportsPage } from "./pages/ReportsPage";

function LoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-cream">
      <Logo size={96} />
      <p className="text-[12px] text-muted">Yükleniyor…</p>
    </div>
  );
}

/**
 * Tüm sayfaları saran kabuk: içerik + ortak footer.
 * Footer her ekranda aynı yerde ve tutarlı görünür.
 */
function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh max-h-dvh flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
      <Footer />
    </div>
  );
}

export function AppRoutes() {
  const { user, loading, needsSetup } = useAuth();

  if (loading) return <LoadingScreen />;

  if (needsSetup) {
    return (
      <AppShell>
        <Routes>
          <Route path="/kurulum" element={<SetupPage />} />
          <Route path="*" element={<Navigate to="/kurulum" replace />} />
        </Routes>
      </AppShell>
    );
  }

  if (!user) {
    return (
      <AppShell>
        <Routes>
          <Route path="/giris" element={<LoginPage />} />
          <Route path="*" element={<Navigate to="/giris" replace />} />
        </Routes>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/raporlar" element={<ReportsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
