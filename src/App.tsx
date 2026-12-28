import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { CRMDataProvider, useCRMData } from './contexts/CRMDataContext';
import { AppShell } from './components/layout/AppShell';
import { LoginScreen } from './components/auth/LoginScreen';
import { useHashRoute } from './router';
import { ErrorBoundary } from './components/common/ErrorBoundary';

// Route-level code splitting: each view is loaded on first visit.
const named = <T extends string>(loader: () => Promise<Record<T, React.ComponentType<any>>>, key: T) =>
  lazy(() => loader().then((m) => ({ default: m[key] })));

const AdminDashboard = named(() => import('./components/admin/AdminDashboard'), 'AdminDashboard');
const EmployeeDashboard = named(() => import('./components/employee/EmployeeDashboard'), 'EmployeeDashboard');
const LeadsListView = named(() => import('./components/leads/LeadsListView'), 'LeadsListView');
const LeadDetailsView = named(() => import('./components/leads/LeadDetailsView'), 'LeadDetailsView');
const PipelineKanban = named(() => import('./components/pipeline/PipelineKanban'), 'PipelineKanban');
const MeetingsView = named(() => import('./components/meetings/MeetingsView'), 'MeetingsView');
const FollowUpsView = named(() => import('./components/followups/FollowUpsView'), 'FollowUpsView');
const TeamManagementView = named(() => import('./components/admin/TeamManagementView'), 'TeamManagementView');
const AuditLogsView = named(() => import('./components/admin/AuditLogsView'), 'AuditLogsView');
const IntegrationsSettingsView = named(() => import('./components/admin/IntegrationsSettingsView'), 'IntegrationsSettingsView');
const AddLeadModal = named(() => import('./components/leads/AddLeadModal'), 'AddLeadModal');
const ScheduleMeetingModal = named(() => import('./components/meetings/ScheduleMeetingModal'), 'ScheduleMeetingModal');
const ScheduleFollowUpModal = named(() => import('./components/followups/ScheduleFollowUpModal'), 'ScheduleFollowUpModal');

const PageSkeleton: React.FC = () => (
  <div className="animate-pulse space-y-4" role="status" aria-label="Loading">
    <div className="h-7 w-48 rounded-lg bg-slate-200" />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-24 rounded-xl bg-slate-200/70" />
      ))}
    </div>
    <div className="h-72 rounded-xl bg-slate-200/70" />
  </div>
);

const ADMIN_ONLY_VIEWS = ['team', 'integrations', 'audit'];

const CRMAppContent: React.FC = () => {
  const { currentUser, isAdmin, isAuthenticated, authLoading } = useAuth();
  const { accessibleLeads } = useCRMData();
  const { route, navigate } = useHashRoute();

  // All hooks must run before any early return (Rules of Hooks).
  const [showAddLeadModal, setShowAddLeadModal] = useState(false);
  const [showScheduleMeetingModal, setShowScheduleMeetingModal] = useState(false);
  const [showScheduleFollowUpModal, setShowScheduleFollowUpModal] = useState(false);

  // Route guard: admin-only pages are not reachable by URL for non-admins.
  const blocked = isAuthenticated && !isAdmin && ADMIN_ONLY_VIEWS.includes(route.view);
  useEffect(() => {
    if (blocked) navigate('dashboard');
  }, [blocked, navigate]);

  if (authLoading) return <PageSkeleton />;
  if (!isAuthenticated || !currentUser) {
    return <LoginScreen />;
  }
  if (blocked) return null;

  const currentView = route.view;
  const selectedLeadId = route.leadId;

  const handleSelectLead = (leadId: string) => navigate('leads', leadId);
  const handleBackToLeads = () => navigate('leads');
  const handleLeadCreated = (newLeadId: string) => navigate('leads', newLeadId);

  // Fallback lead for standalone meeting / follow-up modal triggers
  const defaultLead = accessibleLeads[0];

  return (
    <AppShell
      currentView={currentView}
      onNavigate={(view) => navigate(view)}
      onOpenAddLead={() => setShowAddLeadModal(true)}
      onSelectLead={handleSelectLead}
      pageKey={selectedLeadId ? `lead:${selectedLeadId}` : currentView}
    >
      <Suspense fallback={<PageSkeleton />}>
        {selectedLeadId ? (
          <LeadDetailsView leadId={selectedLeadId} onBack={handleBackToLeads} />
        ) : (
          <>
            {currentView === 'dashboard' &&
              (isAdmin ? (
                <AdminDashboard
                  onSelectLead={handleSelectLead}
                  onOpenPipeline={() => navigate('pipeline')}
                  onOpenTeam={() => navigate('team')}
                  onAddLead={() => setShowAddLeadModal(true)}
                />
              ) : (
                <EmployeeDashboard
                  onSelectLead={handleSelectLead}
                  onAddLead={() => setShowAddLeadModal(true)}
                  onScheduleFollowUp={() => setShowScheduleFollowUpModal(true)}
                  onScheduleMeeting={() => setShowScheduleMeetingModal(true)}
                  onOpenPipeline={() => navigate('pipeline')}
                />
              ))}

            {currentView === 'leads' && (
              <LeadsListView onSelectLead={handleSelectLead} onAddLead={() => setShowAddLeadModal(true)} />
            )}

            {currentView === 'pipeline' && (
              <PipelineKanban onSelectLead={handleSelectLead} onAddLead={() => setShowAddLeadModal(true)} />
            )}

            {currentView === 'meetings' && (
              <MeetingsView
                onScheduleMeeting={() => setShowScheduleMeetingModal(true)}
                onAddLead={() => setShowAddLeadModal(true)}
                onSelectLead={handleSelectLead}
              />
            )}

            {currentView === 'followups' && (
              <FollowUpsView
                onScheduleFollowUp={() => setShowScheduleFollowUpModal(true)}
                onAddLead={() => setShowAddLeadModal(true)}
                onSelectLead={handleSelectLead}
              />
            )}

            {currentView === 'team' && <TeamManagementView />}
            {currentView === 'integrations' && <IntegrationsSettingsView />}
            {currentView === 'audit' && <AuditLogsView />}
          </>
        )}

        {showAddLeadModal && (
          <AddLeadModal
            isOpen={showAddLeadModal}
            onClose={() => setShowAddLeadModal(false)}
            onLeadCreated={handleLeadCreated}
          />
        )}

        {accessibleLeads.length > 0 && showScheduleMeetingModal && (
          <ScheduleMeetingModal
            leads={accessibleLeads}
            isOpen={showScheduleMeetingModal}
            onClose={() => setShowScheduleMeetingModal(false)}
          />
        )}

        {defaultLead && showScheduleFollowUpModal && (
          <ScheduleFollowUpModal
            lead={defaultLead}
            isOpen={showScheduleFollowUpModal}
            onClose={() => setShowScheduleFollowUpModal(false)}
          />
        )}
      </Suspense>
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CRMDataProvider>
          <CRMAppContent />
        </CRMDataProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
