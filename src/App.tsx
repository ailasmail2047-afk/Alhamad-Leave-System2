/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { PasswordModal } from './components/PasswordModal';
import { ProducersModal } from './components/ProducersModal';
import { PolicyWizardModal } from './components/PolicyWizardModal';
import { RenewalModal } from './components/RenewalModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { HomePage } from './pages/HomePage';
import { PoliciesSearchPage } from './pages/PoliciesSearchPage';
import { PolicyIssuancePage } from './pages/PolicyIssuancePage';
import { EndorsementsPage } from './pages/EndorsementsPage';
import { ClaimsPage } from './pages/ClaimsPage';
import { ClaimsReportPage } from './pages/ClaimsReportPage';
import { ReinsuranceTreatiesPage } from './pages/ReinsuranceTreatiesPage';
import { ReinsuranceAccountPage } from './pages/ReinsuranceAccountPage';
import { PrintCenterPage } from './pages/PrintCenterPage';
import { DocumentsUploadPage } from './pages/DocumentsUploadPage';
import { CustomersPage } from './pages/CustomersPage';
import { AssetsPage } from './pages/AssetsPage';
import { ConditionsPage } from './pages/ConditionsPage';
import { ReportsPage } from './pages/ReportsPage';
import { UsersPage } from './pages/UsersPage';
import { SecurityPage } from './pages/SecurityPage';

const AppContent: React.FC = () => {
  const { me, route } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!me) {
    return <AuthScreen />;
  }

  const renderPage = () => {
    if (route === 'home' || route === 'apps') return <HomePage />;
    if (route === 'sgen' || route === 'scar') return <PoliciesSearchPage />;
    if (route === 'gen' || route === 'car') return <PolicyIssuancePage />;
    if (route.startsWith('end_')) return <EndorsementsPage />;
    if (route === 'clm') return <ClaimsPage />;
    if (route === 'crep') return <ClaimsReportPage />;
    if (route === 'ri') return <ReinsuranceTreatiesPage />;
    if (route === 'ra') return <ReinsuranceAccountPage />;
    if (route === 'prt') return <PrintCenterPage />;
    if (route === 'upl') return <DocumentsUploadPage />;
    if (route === 'cust') return <CustomersPage />;
    if (route === 'ast') return <AssetsPage />;
    if (route === 'conds') return <ConditionsPage />;
    if (route === 'rep') return <ReportsPage />;
    if (route === 'usr') return <UsersPage />;
    if (route === 'sec') return <SecurityPage />;
    return <HomePage />;
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
    >
      <Sidebar mobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar onOpenMobile={() => setMobileMenuOpen(true)} />
        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">{renderPage()}</main>
      </div>

      <PasswordModal />
      <ProducersModal />
      <PolicyWizardModal />
      <RenewalModal />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
      <OfflineIndicator />
    </AppProvider>
  );
}
