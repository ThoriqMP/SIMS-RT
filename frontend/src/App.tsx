import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { PengumumanPage } from './pages/PengumumanPage';
import { PengumumanDetailPage } from './pages/PengumumanDetailPage';
import { PengumumanCreatePage } from './pages/PengumumanCreatePage';
import { PengurusPage } from './pages/PengurusPage';
import { GaleriPage } from './pages/GaleriPage';
import { GaleriDetailPage } from './pages/GaleriDetailPage';
import { GaleriCreatePage } from './pages/GaleriCreatePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterInvitePage } from './pages/RegisterInvitePage';
import { VerifikasiPage } from './pages/VerifikasiPage';
import { DashboardPage } from './pages/DashboardPage';
import { KependudukanPage } from './pages/KependudukanPage';
import { SuratPage } from './pages/SuratPage';
import { KeuanganPage } from './pages/KeuanganPage';
import { InventarisPage } from './pages/InventarisPage';
import { PengaduanPage } from './pages/PengaduanPage';
import { LaporanPage } from './pages/LaporanPage';
import { ProfilPage } from './pages/ProfilPage';
import { ProfilEditPage } from './pages/ProfilEditPage';
import { ProfilKeluargaPage } from './pages/ProfilKeluargaPage';
import { ProfilKeamananPage } from './pages/ProfilKeamananPage';
import { ManajemenPenggunaPage } from './pages/ManajemenPenggunaPage';
import { ErrorPage } from './pages/ErrorPage';
import { LoadingScreen } from './components/LoadingState';
import { ErrorBoundary } from './components/ErrorBoundary';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <LoadingScreen label="Memuat sesi SIM-RT..." />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
          <ErrorBoundary>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/pengumuman" element={<PengumumanPage />} />
              <Route path="/pengumuman/tambah" element={<PengumumanCreatePage />} />
              <Route path="/pengumuman/:id" element={<PengumumanDetailPage />} />
              <Route path="/pengurus" element={<PengurusPage />} />
              <Route path="/galeri" element={<GaleriPage />} />
              <Route path="/galeri/:id" element={<GaleriDetailPage />} />
              <Route path="/login" element={<LoginPage />} />
            <Route path="/register-invite" element={<RegisterInvitePage />} />
              <Route path="/verifikasi/:token" element={<VerifikasiPage />} />

              <Route
                element={
                  <ProtectedRoute>
                    <Layout />
                  </ProtectedRoute>
                }
              >
                <Route path="/dasbor" element={<DashboardPage />} />
                <Route path="/dasbor/galeri" element={<GaleriPage embedded />} />
                <Route path="/dasbor/galeri/tambah" element={<GaleriCreatePage />} />
                <Route path="/dasbor/galeri/:id" element={<GaleriDetailPage embedded />} />
                <Route path="/dasbor/pengurus" element={<PengurusPage embedded />} />
                <Route path="/kependudukan" element={<KependudukanPage />} />
                <Route path="/pengguna" element={<ManajemenPenggunaPage />} />
                <Route path="/surat" element={<SuratPage />} />
                <Route path="/keuangan" element={<KeuanganPage />} />
                <Route path="/inventaris" element={<InventarisPage />} />
                <Route path="/pengaduan" element={<PengaduanPage />} />
                <Route path="/laporan" element={<LaporanPage />} />
                <Route path="/profil" element={<ProfilPage />} />
                <Route path="/profil/edit" element={<ProfilEditPage />} />
                <Route path="/profil/keluarga" element={<ProfilKeluargaPage />} />
                <Route path="/profil/keamanan" element={<ProfilKeamananPage />} />
              </Route>

            <Route path="/akses-ditolak" element={<ErrorPage variant="403" />} />
            <Route path="/gangguan" element={<ErrorPage variant="500" />} />
            <Route path="/offline" element={<ErrorPage variant="network" />} />
            <Route path="*" element={<ErrorPage variant="404" />} />
        </Routes>
      </ErrorBoundary>
    </BrowserRouter>
    </AuthProvider >
  );
}

export default App;
