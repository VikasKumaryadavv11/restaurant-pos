import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const hasToken = typeof window !== 'undefined' && Boolean(localStorage.getItem('accessToken'));
  return isAuthenticated && hasToken ? <>{children}</> : <Navigate to="/login" replace />;
}
