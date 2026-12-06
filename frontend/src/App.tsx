import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, PublicOnlyRoute } from '@/components/RouteGuards';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import { NotificationsPage } from '@/pages/account/NotificationsPage';
import { ProfilePage } from '@/pages/account/ProfilePage';
import { SettingsPage } from '@/pages/account/SettingsPage';
import { AnnouncementsPage } from '@/pages/announcements/AnnouncementsPage';
import { ContributionsPage } from '@/pages/contributions/ContributionsPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { GroupPage } from '@/pages/group/GroupPage';
import { LoanDetailPage } from '@/pages/loans/LoanDetailPage';
import { LoansPage } from '@/pages/loans/LoansPage';
import { MeetingDetailPage } from '@/pages/meetings/MeetingDetailPage';
import { MeetingsPage } from '@/pages/meetings/MeetingsPage';
import { MemberDetailPage } from '@/pages/members/MemberDetailPage';
import { MembersPage } from '@/pages/members/MembersPage';
import { ForgotPasswordPage } from '@/pages/public/ForgotPasswordPage';
import { InvitationPage } from '@/pages/public/InvitationPage';
import { LandingPage } from '@/pages/public/LandingPage';
import { LoginPage } from '@/pages/public/LoginPage';
import { RegisterPage } from '@/pages/public/RegisterPage';
import { ResetPasswordPage } from '@/pages/public/ResetPasswordPage';
import { RepaymentsPage } from '@/pages/repayments/RepaymentsPage';
import { ReportsPage } from '@/pages/reports/ReportsPage';

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            {/* Public pages */}
            <Route path="/" element={<LandingPage />} />
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicOnlyRoute>
                  <RegisterPage />
                </PublicOnlyRoute>
              }
            />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/invitations/:token" element={<InvitationPage />} />

            {/* Authenticated pages */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/group"
              element={
                <ProtectedRoute>
                  <GroupPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/members"
              element={
                <ProtectedRoute
                  allowedRoles={['CHAIRPERSON', 'TREASURER', 'SECRETARY']}
                >
                  <MembersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/members/:memberId"
              element={
                <ProtectedRoute
                  allowedRoles={['CHAIRPERSON', 'TREASURER', 'SECRETARY']}
                >
                  <MemberDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/contributions"
              element={
                <ProtectedRoute>
                  <ContributionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/loans"
              element={
                <ProtectedRoute>
                  <LoansPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/loans/:loanId"
              element={
                <ProtectedRoute>
                  <LoanDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/repayments"
              element={
                <ProtectedRoute>
                  <RepaymentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/meetings"
              element={
                <ProtectedRoute>
                  <MeetingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/meetings/:meetingId"
              element={
                <ProtectedRoute>
                  <MeetingDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/announcements"
              element={
                <ProtectedRoute>
                  <AnnouncementsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute allowedRoles={['CHAIRPERSON', 'TREASURER']}>
                  <ReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
