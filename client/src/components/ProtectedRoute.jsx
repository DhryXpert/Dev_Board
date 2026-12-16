import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#fcfbfc] dark:bg-[#0f0f14] flex items-center justify-center transition-colors duration-300">
        <div className="w-8 h-8 border-3 border-[#00A0C8]/20 border-t-[#00A0C8] rounded-full animate-spin" />
      </div>
    );
  }

  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
