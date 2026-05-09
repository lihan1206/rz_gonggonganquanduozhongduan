import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Spin, message } from "antd";
import { apiClient } from "./api/client";
import { UserInfo } from "./api/types";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { AppShell } from "./components/AppShell";
import { LoginPage } from "./pages/login/LoginPage";
import { DashboardPage } from "./pages/dashboard/DashboardPage";
import { AlarmsPage } from "./pages/alarms/AlarmsPage";
import { UsersPage } from "./pages/users/UsersPage";

function ProtectedRoutes({ user }: { user: UserInfo }) {
  return (
    <Routes>
      <Route path="/" element={<AppShell user={user} />}>
        <Route index element={user.role === "admin" ? <DashboardPage /> : <Navigate to="/alarms" replace />} />
        <Route path="alarms" element={<AlarmsPage user={user} />} />
        <Route path="users" element={user.role === "admin" ? <UsersPage /> : <Navigate to="/alarms" replace />} />
      </Route>
      <Route path="*" element={<Navigate to={user.role === "admin" ? "/" : "/alarms"} replace />} />
    </Routes>
  );
}

export default function App() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const location = useLocation();

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      setLoading(false);
      return;
    }
    apiClient
      .get<UserInfo>("/auth/me")
      .then((response) => setUser(response.data))
      .catch(() => {
        localStorage.removeItem("access_token");
        if (location.pathname !== "/login") {
          message.warning("登录状态已失效，请重新登录");
        }
      })
      .finally(() => setLoading(false));
  }, [location.pathname]);

  if (loading) {
    return <Spin fullscreen tip="系统加载中，请稍候..." />;
  }

  return (
    <ErrorBoundary>
      {user ? (
        <ProtectedRoutes user={user} />
      ) : (
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      )}
    </ErrorBoundary>
  );
}
