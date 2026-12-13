import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import LabPage from "./pages/LabPage";

const ProtectedRoute = lazy(() => import("./components/ProtectedRoute"));
const AuraAI = lazy(() => import("./pages/AuraAI"));
const BibliotecaPage = lazy(() => import("./pages/BibliotecaPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const DashboardAluno = lazy(() => import("./pages/DashboardAluno"));
const DashboardProfessor = lazy(() => import("./pages/DashboardProfessor"));

const fallbackRota = (
  <div
    role="status"
    style={{
      minHeight: "100vh",
      display: "grid",
      placeItems: "center",
      background: "#0b0712",
      color: "#f2eff6",
      fontFamily: "inherit",
    }}
  >
    Carregando...
  </div>
);

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={fallbackRota}>
        <Routes>
          {/* Página de login */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/login/" element={<LoginPage />} />

          {/* Dashboards protegidos por autenticação */}
          <Route
            path="/app/dashboard/aluno/*"
            element={
              <ProtectedRoute papel="aluno">
                <DashboardAluno />
              </ProtectedRoute>
            }
          />

          <Route
            path="/app/dashboard/professor/*"
            element={
              <ProtectedRoute papel="professor">
                <DashboardProfessor />
              </ProtectedRoute>
            }
          />

          {/* AURA protegida por autenticação */}
          <Route
            path="/aura"
            element={
              <ProtectedRoute>
                <AuraAI />
              </ProtectedRoute>
            }
          />

          <Route
            path="/aura/"
            element={
              <ProtectedRoute>
                <AuraAI />
              </ProtectedRoute>
            }
          />

          {/* Biblioteca Digital protegida por autenticação */}
          <Route
            path="/biblioteca"
            element={
              <ProtectedRoute>
                <BibliotecaPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/biblioteca/"
            element={
              <ProtectedRoute>
                <BibliotecaPage />
              </ProtectedRoute>
            }
          />

          {/* Demais páginas do EducaCube */}
          <Route path="/*" element={<LabPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
