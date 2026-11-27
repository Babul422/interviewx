import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { PATHS } from './paths';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { Landing } from '../pages/Landing';
import { Login } from '../pages/Login';
import { Dashboard } from '../pages/Dashboard';
import { Profile } from '../pages/Profile';
import { InterviewRoom } from '../pages/InterviewRoom';
import { Onboarding } from '../pages/Onboarding';

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path={PATHS.HOME} element={<Landing />} />
      <Route path={PATHS.LOGIN} element={<Login />} />
      <Route
        path={PATHS.ONBOARDING}
        element={
          <ProtectedRoute requireOnboarding={false}>
            <Onboarding />
          </ProtectedRoute>
        }
      />
      <Route
        path={PATHS.DASHBOARD}
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path={PATHS.PROFILE}
        element={
          <ProtectedRoute requireOnboarding={false}>
            <Profile />
          </ProtectedRoute>
        }
      />
      <Route
        path={PATHS.INTERVIEW_ROOM}
        element={
          <ProtectedRoute>
            <InterviewRoom />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to={PATHS.HOME} replace />} />
    </Routes>
  );
};

