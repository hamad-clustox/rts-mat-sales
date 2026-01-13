import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from './components/Layout/DashboardLayout';
import DraftsPage from './pages/DraftsPage';
import MetricsPage from './pages/MetricsPage';
import { ToastProvider } from './components/ToastContainer';

function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <DashboardLayout>
          <Routes>
            <Route path="/" element={<Navigate to="/drafts" replace />} />
            <Route path="/drafts" element={<DraftsPage />} />
            <Route path="/metrics" element={<MetricsPage />} />
          </Routes>
        </DashboardLayout>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
