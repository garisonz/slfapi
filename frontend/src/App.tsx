import { Link, Navigate, Outlet, Route, Routes } from "react-router";
import { useAuth } from "./auth/AuthContext";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import Workspace from "./components/Workspace";
import Navbar from "./components/Navbar";
import AccountPage from "./pages/AccountPage";
import ConceptGuidePage from "./pages/ConceptGuidePage";
import DashboardPage from "./pages/DashboardPage";
import InsightsPage from "./pages/InsightsPage";
import LoginPage from "./pages/LoginPage";
import PursuitsPage from "./pages/PursuitsPage";
import RepositoryPage from "./pages/RepositoryPage";
import RoutinesPage from "./pages/RoutinesPage";
import SignupPage from "./pages/SignupPage";

function App() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />
      <Route element={<div className="guest"><Navbar /><main><Outlet /></main></div>}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<Workspace />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/pursuits" element={<PursuitsPage />} />
          <Route path="/routines" element={<RoutinesPage />} />
          <Route path="/pursuits/:pursuitId/:tab?" element={<RepositoryPage />} />
          <Route path="/insights" element={<InsightsPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/concept-guide" element={<ConceptGuidePage />} />
        </Route>
      </Route>
      <Route path="*" element={
        <section className="guest">
          <h1>Page not found</h1>
          <Link className="text-link" to={user ? "/dashboard" : "/login"}>Go to your home page</Link>
        </section>
      } />
    </Routes>
  );
}

export default App;
