import React from 'react';
import { BackofficePanel } from './components/backoffice/BackofficePanel';
import { EmployeeMobileApp } from './components/employee/EmployeeMobileApp';
import { LoginView } from './components/LoginView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { HRMProvider, useHRM } from './context/HRMContext';

const AppRouter: React.FC = () => {
  const { authReady, isAuthenticated, workspaceMode } = useHRM();

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-base font-bold text-white">
            K
          </div>
          <p className="text-sm font-medium text-slate-600">Menghubungkan KaryaPulse HRM...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginView />;
  }

  return workspaceMode === 'manager' ? <BackofficePanel /> : <EmployeeMobileApp />;
};

export default function App() {
  return (
    <HRMProvider>
      <OfflineIndicator />
      <AppRouter />
    </HRMProvider>
  );
}
