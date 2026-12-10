import React from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { AdminLayout } from '../layouts/AdminLayout';
import { LoginPage } from '../features/auth/LoginPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { OrganizationPage } from '../features/organization/OrganizationPage';
import { BranchesPage } from '../features/organization/BranchesPage';
import { TeamsPage } from '../features/organization/TeamsPage';
import { HuynhTruongPage } from '../features/huynh-truong/HuynhTruongPage';
import { DoanSinhPage } from '../features/doan-sinh/DoanSinhPage';
import { TransferPage } from '../features/memberships/TransferPage';
import { PositionsPage } from '../features/positions/PositionsPage';
import { ActivitiesPage } from '../features/activities/ActivitiesPage';
import { AttendancePage } from '../features/attendance/AttendancePage';
import { ReportsPage } from '../features/reports/ReportsPage';
import { UsersPage } from '../features/users/UsersPage';
import { AuditLogPage } from '../features/users/AuditLogPage';
import { ProfilePage } from '../features/profile/ProfilePage';

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/',
    element: <AdminLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'organization', element: <OrganizationPage /> },
      { path: 'branches', element: <BranchesPage /> },
      { path: 'teams', element: <TeamsPage /> },
      { path: 'huynh-truong', element: <HuynhTruongPage /> },
      { path: 'doan-sinh', element: <DoanSinhPage /> },
      { path: 'transfers', element: <TransferPage /> },
      { path: 'positions', element: <PositionsPage /> },
      { path: 'activities', element: <ActivitiesPage /> },
      { path: 'attendance', element: <AttendancePage /> },
      { path: 'reports', element: <ReportsPage /> },
      { path: 'users', element: <UsersPage /> },
      { path: 'audit-log', element: <AuditLogPage /> },
      { path: 'profile', element: <ProfilePage /> },
    ],
  },
]);
