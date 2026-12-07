import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { AppStoreProvider } from '@/context/AppStoreContext';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { AnalyticsPage } from '@/pages/analytics/AnalyticsPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ChatPage } from '@/pages/chat/ChatPage';
import { ConversationsPage } from '@/pages/conversations/ConversationsPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { EscalationsPage } from '@/pages/escalations/EscalationsPage';
import { KnowledgeBasePage } from '@/pages/knowledge-base/KnowledgeBasePage';
import { OrdersPage } from '@/pages/orders/OrdersPage';
import { RefundsPage } from '@/pages/refunds/RefundsPage';
import { ReturnsPage } from '@/pages/returns/ReturnsPage';
import { SecurityPage } from '@/pages/security/SecurityPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';

export const App: React.FC = () => (
  <ThemeProvider>
    <AuthProvider>
      <AppStoreProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/chat" element={<ChatPage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/refunds" element={<RefundsPage />} />
              <Route path="/returns" element={<ReturnsPage />} />
              <Route path="/escalations" element={<EscalationsPage />} />
              <Route path="/conversations" element={<ConversationsPage />} />
              <Route path="/knowledge-base" element={<KnowledgeBasePage />} />
              <Route
                path="/analytics"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AnalyticsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/security"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <SecurityPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </AppStoreProvider>
    </AuthProvider>
  </ThemeProvider>
);

export default App;
