import { Navigate, Route, Routes } from 'react-router';
import { Toaster } from 'sonner';

import Layout from './components/Layout';
import { Spinner } from './components/ui';
import { useAuth } from './lib/AuthContext';
import { LiveDataProvider } from './lib/LiveData';
import Dashboard from './pages/Dashboard';
import Dealers from './pages/Dealers';
import Login from './pages/Login';
import Orders from './pages/Orders';
import Products from './pages/Products';
import ServiceDesk from './pages/ServiceDesk';

export default function App() {
  const { admin, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <>
      <Toaster position="top-right" richColors closeButton />
      {!admin ? (
        <Routes>
          <Route path="*" element={<Login />} />
        </Routes>
      ) : (
        // Live listeners only start after an admin is signed in (rules require it).
        <LiveDataProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="orders" element={<Orders />} />
              <Route path="dealers" element={<Dealers />} />
              <Route path="service" element={<ServiceDesk />} />
              <Route path="products" element={<Products />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </LiveDataProvider>
      )}
    </>
  );
}
