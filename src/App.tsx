import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { LoginScreen } from './components/auth/LoginScreen';
import { ToastContainer } from './components/common/UIPrimitives';
import { SidebarLayout } from './components/layout/SidebarLayout';
import { BenchView } from './components/modules/BenchView';
import { CandidatesView } from './components/modules/CandidatesView';
import { ClientsView } from './components/modules/ClientsView';
import { CommercialsView } from './components/modules/CommercialsView';
import { DashboardView } from './components/modules/DashboardView';
import { FollowUpsView } from './components/modules/FollowUpsView';
import { GlobalSearchView } from './components/modules/GlobalSearchView';
import { InterviewsView } from './components/modules/InterviewsView';
import { ReportsView } from './components/modules/ReportsView';
import { RequirementsView } from './components/modules/RequirementsView';
import { RequirementSharingView } from './components/modules/RequirementSharingView';
import { SettingsView } from './components/modules/SettingsView';
import { VendorsView } from './components/modules/VendorsView';

const AppContent: React.FC = () => {
  const { currentUser, activeSection } = useApp();

  if (!currentUser) {
    return (
      <>
        <LoginScreen />
        <ToastContainer />
      </>
    );
  }

  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return <DashboardView />;
      case 'requirements':
        return <RequirementsView />;
      case 'candidates':
        return <CandidatesView />;
      case 'bench':
        return <BenchView />;
      case 'vendors':
        return <VendorsView />;
      case 'clients':
        return <ClientsView />;
      case 'sharing':
        return <RequirementSharingView />;
      case 'interviews':
        return <InterviewsView />;
      case 'commercials':
        return <CommercialsView />;
      case 'followups':
        return <FollowUpsView />;
      case 'search':
        return <GlobalSearchView />;
      case 'reports':
        return <ReportsView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <>
      <SidebarLayout>{renderSection()}</SidebarLayout>
      <ToastContainer />
    </>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
