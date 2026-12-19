import { Link, Navigate, Route, Routes } from "react-router";
import { useAuth } from "./auth/AuthContext";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import Breadcrumbs from "./components/Breadcrumbs";
import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import AccountPage from "./pages/AccountPage";
import ConceptGuidePage from "./pages/ConceptGuidePage";
import DashboardPage from "./pages/DashboardPage";
import InsightsPage from "./pages/InsightsPage";
import LoginPage from "./pages/LoginPage";
import PursuitsPage from "./pages/PursuitsPage";
import RepositoryPage from "./pages/RepositoryPage";
import SignupPage from "./pages/SignupPage";

function App() {
  const { user } = useAuth();

  return (
    <div className={user ? "workspace" : "guest"}>
      {user ? <Sidebar user={user} /> : <Navbar />}
      <main>
        {user && <Breadcrumbs />}
        <Routes>
          <Route path="/" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/pursuits" element={<PursuitsPage />} />
            <Route path="/pursuits/:pursuitId/:tab?" element={<RepositoryPage />} />
            <Route path="/insights" element={<InsightsPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/concept-guide" element={<ConceptGuidePage />} />
          </Route>
          <Route path="*" element={
            <section>
              <h1>Page not found</h1>
              <Link className="text-link" to={user ? "/dashboard" : "/login"}>Go to your home page</Link>
            </section>
          } />
        </Routes>
      </main>
    </div>
  );
}

export default App;
