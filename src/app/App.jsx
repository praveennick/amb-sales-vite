import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import ThemeProvider from "../shared/theme/ThemeProvider";
import { useTheme } from "../shared/theme/theme";
import AuthProvider from "../features/auth/AuthProvider";
import { useAuth } from "../features/auth/auth";
import ProtectedRoute from "../features/auth/ProtectedRoute";
import LoadingSpinner from "../shared/ui/LoadingSpinner";
import ErrorBoundary from "../shared/ui/ErrorBoundary";
import { shops } from "../shared/shops";
const AppLayout = lazy(() => import("./layout/AppLayout"));
const Login = lazy(() => import("../features/auth/LoginPage"));
const Dashboard = lazy(() => import("../features/sales/SalesDashboardPage"));
const ShopSelection = lazy(() => import("../features/sales/ShopSelectionPage"));
const DataSubmission = lazy(() => import("../features/sales/SalesEntryPage"));
const DailySpends = lazy(() => import("../features/expenses/ExpensesPage"));
const InventoryPage = lazy(() => import("../features/inventory/InventoryPage"));
const AdminAccess = lazy(() => import("../features/admin/AdminAccessPage"));
const Records = lazy(() => import("../features/sales/SalesRecordsPage"));
function Home() {
  const { user, loading, isAdmin } = useAuth();
  if (loading) return <LoadingSpinner fullScreen />;
  return (
    <Navigate
      to={user ? (isAdmin ? "/dashboard" : "/stores") : "/login"}
      replace
    />
  );
}
function ThemedApp() {
  const { theme } = useTheme();
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <ToastContainer limit={3} theme={theme} />
          <Suspense fallback={<LoadingSpinner fullScreen />}>
            <Routes>
              <Route path="/login" element={<Login />} />
              {[
                ["/shopSelection", "/stores"],
                ["/daily-spends", "/expenses"],
                ["/testing", "/sales-records"],
                ...shops.map((shop) => [
                  shop.path.replace("/sales/", "/submit/"),
                  shop.path,
                ]),
              ].map(([previous, current]) => (
                <Route
                  key={previous}
                  path={previous}
                  element={<Navigate to={current} replace />}
                />
              ))}
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/stores" element={<ShopSelection />} />
                  {shops.map((shop) => (
                    <Route
                      key={shop.path}
                      path={shop.path}
                      element={
                        <DataSubmission key={shop.name} shopName={shop.name} />
                      }
                    />
                  ))}
                  <Route element={<ProtectedRoute adminOnly />}>
                    <Route path="/admin-access" element={<AdminAccess />} />
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/expenses" element={<DailySpends />} />
                    <Route path="/inventory" element={<InventoryPage />} />
                    <Route path="/sales-records" element={<Records />} />
                  </Route>
                </Route>
              </Route>
              <Route path="/" element={<Home />} />
              <Route path="*" element={<Home />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ThemedApp />
    </ThemeProvider>
  );
}
