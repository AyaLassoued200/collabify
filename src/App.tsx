import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import UsersPage from "./pages/UsersPage";
import Login from "./pages/Login"; // adapte si ton fichier s'appelle différemment
import type { JSX } from "react";
import SellersRequests from "./pages/SellersRequests";
import AdminOrders from "./pages/AdminOrders";
import CommissionsPage from "./pages/CommissionsPage";
import SellerRequestsPage from "./pages/SellerRequestsPage";
import ComplaintsPage from "./pages/ComplaintsPage";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f3f1f0] flex">
      <Sidebar />
      <main className="flex-1">{children}</main>
    </div>
  );
}

function PrivateRoute({ children }: { children: JSX.Element }) {
  const token = localStorage.getItem("accessToken");
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* PUBLIC */}
        <Route path="/login" element={<Login />} />

        {/* PRIVATE */}
        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              <Shell>
                <Dashboard />
              </Shell>
            </PrivateRoute>
          }
        />

        <Route
          path="/users"
          element={
            <PrivateRoute>
              <Shell>
                <UsersPage />
              </Shell>
            </PrivateRoute>
          }
        />
        <Route
          path="/users/admins"
          element={
            <PrivateRoute>
              <Shell>
                <UsersPage />
              </Shell>
            </PrivateRoute>
          }
        />
        <Route
          path="/users/sellers"
          element={
            <PrivateRoute>
              <Shell>
                <UsersPage />
              </Shell>
            </PrivateRoute>
          }
        />
        <Route
          path="/users/influencers"
          element={
            <PrivateRoute>
              <Shell>
                <UsersPage />
              </Shell>
            </PrivateRoute>
          }
        />
        <Route
          path="/users/clients"
          element={
            <PrivateRoute>
              <Shell>
                <UsersPage />
              </Shell>
            </PrivateRoute>
          }
        />
        <Route
          path="/admin/sellers-requests"
          element={
            <PrivateRoute>
              <Shell>
                <SellersRequests />
              </Shell>
           </PrivateRoute>
          }
        />
        <Route
          path="/admin/orders"
          element={
          <PrivateRoute>
            <Shell>
             <AdminOrders />
            </Shell>
          </PrivateRoute>
          }
        />
<Route
  path="/admin/commissions"
  element={
    <PrivateRoute>
      <Shell>
        <CommissionsPage />
      </Shell>
    </PrivateRoute>
  }
/>
<Route path="/complaints" element={<Shell><ComplaintsPage /></Shell>} />
<Route path="/seller-requests" element={<Shell><SellerRequestsPage /></Shell>} />

        {/* default */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}