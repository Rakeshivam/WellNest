'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CheckCircle2,
  Database,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import type { StaffRole } from '@wellnest/validation';
import { AuthSplitShell } from '@/components/auth/AuthSplitShell';
import { StaffMfaAuthCard } from '@/components/auth/StaffMfaAuthCard';
import { useAuth } from '@/components/providers/AuthProvider';
import { wellnestApi } from '@/lib/api-client';
import {
  ProvisionedCredentialsBanner,
  type ProvisionedCredentialPayload,
} from './ProvisionedCredentialsBanner';

type PlatformTab = 'TENANTS' | 'DIRECTORY' | 'PILOTS' | 'SYSOPS';

const STAFF_ROLE_OPTIONS: readonly StaffRole[] = [
  'FACILITY_ADMIN',
  'CLINICIAN',
  'PHARMACIST',
  'COORDINATOR',
  'NURSE',
  'SYSTEM_ADMIN',
];

export function PlatformConsoleWorkspace() {
  const queryClient = useQueryClient();
  const { session, isReady, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<PlatformTab>('TENANTS');
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [credentialNotice, setCredentialNotice] = useState<ProvisionedCredentialPayload | null>(
    null,
  );
  const [statusBanner, setStatusBanner] = useState<{ tone: 'teal' | 'rose'; text: string } | null>(
    null,
  );

  // Create Tenant modal state
  const [createTenantOpen, setCreateTenantOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newEmergencyPhone, setNewEmergencyPhone] = useState('108');
  const [newAfterHours, setNewAfterHours] = useState('Surgical & Cardiology Duty Desk');
  const [newPathway, setNewPathway] = useState('Adult Elective Surgery Discharge');
  const [newTeamName, setNewTeamName] = useState('Discharge Transition Team A');
  const [initAdminName, setInitAdminName] = useState('');
  const [initAdminEmail, setInitAdminEmail] = useState('');
  const [initAdminPassword, setInitAdminPassword] = useState('');

  // Directory provisioning forms
  const [teamName, setTeamName] = useState('');
  const [teamPathway, setTeamPathway] = useState('Adult Care Transition');
  const [teamEmail, setTeamEmail] = useState('');

  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState<StaffRole>('CLINICIAN');
  const [staffPassword, setStaffPassword] = useState('');

  // Pilot provisioning modal
  const [provisionPilotId, setProvisionPilotId] = useState<string | null>(null);
  const [pilotSlug, setPilotSlug] = useState('');
  const [pilotPhone, setPilotPhone] = useState('108');
  const [pilotRoute, setPilotRoute] = useState('24/7 Duty Clinical Desk');
  const [pilotPassword, setPilotPassword] = useState('');

  const isSystemAdmin = Boolean(
    session && session.actor.kind === 'STAFF' && session.actor.staffRole === 'SYSTEM_ADMIN',
  );

  const overviewQuery = useQuery({
    queryKey: ['platform-overview'],
    enabled: isSystemAdmin,
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/platform/overview');
      if (error || !data) throw new Error('Could not load multi-tenant platform overview.');
      return data;
    },
  });

  const tenants = overviewQuery.data?.tenants ?? [];
  const activeTenantId = selectedTenantId ?? tenants[0]?.id ?? null;

  const tenantDetailQuery = useQuery({
    queryKey: ['platform-tenant-detail', activeTenantId],
    enabled: isSystemAdmin && Boolean(activeTenantId),
    queryFn: async () => {
      const { data, error } = await wellnestApi.GET('/v1/platform/tenants/{facilityId}/details', {
        params: { path: { facilityId: activeTenantId! } },
      });
      if (error || !data) throw new Error('Could not load tenant roster.');
      return data;
    },
  });

  const createTenantMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await wellnestApi.POST('/v1/platform/tenants', {
        body: {
          name: newName.trim(),
          slug: newSlug.trim().toLowerCase(),
          emergencyPhone: newEmergencyPhone.trim(),
          afterHoursRoute: newAfterHours.trim(),
          defaultPathway: newPathway.trim(),
          defaultTeamName: newTeamName.trim(),
          ...(initAdminName.trim() && initAdminEmail.trim() && initAdminPassword.length >= 10
            ? {
                initialAdminName: initAdminName.trim(),
                initialAdminEmail: initAdminEmail.trim(),
                initialAdminPassword: initAdminPassword,
              }
            : {}),
        },
      });
      if (error || !data) {
        throw new Error((error as { message?: string })?.message ?? 'Failed to create hospital tenant.');
      }
      return data;
    },
    onSuccess: (created) => {
      setCreateTenantOpen(false);
      setSelectedTenantId(created.facility.id);
      setNewName('');
      setNewSlug('');
      setInitAdminName('');
      setInitAdminEmail('');
      setInitAdminPassword('');
      setStatusBanner({
        tone: 'teal',
        text: `Provisioned hospital tenant "${created.facility.name}" (${created.facility.slug}).`,
      });
      if (created.initialAdmin) {
        setCredentialNotice({
          facilitySlug: created.facility.slug,
          email: created.initialAdmin.email,
          displayName: created.initialAdmin.displayName,
          role: created.initialAdmin.role,
          mfaSecret: created.initialAdmin.mfaSecret,
          otpauthUrl: created.initialAdmin.otpauthUrl,
        });
      }
      void queryClient.invalidateQueries({ queryKey: ['platform-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['platform-tenant-detail'] });
    },
    onError: (err: Error) => setStatusBanner({ tone: 'rose', text: err.message }),
  });

  const toggleSuspendMutation = useMutation({
    mutationFn: async (params: { facilityId: string; suspended: boolean }) => {
      const { data, error } = await wellnestApi.PATCH('/v1/platform/tenants/{facilityId}', {
        params: { path: { facilityId: params.facilityId } },
        body: { suspended: params.suspended },
      });
      if (error || !data) throw new Error('Could not update tenant status.');
      return data;
    },
    onSuccess: (res) => {
      setStatusBanner({
        tone: 'teal',
        text: `Tenant "${res.name}" is now ${res.suspended ? 'SUSPENDED' : 'ACTIVE'}.`,
      });
      void queryClient.invalidateQueries({ queryKey: ['platform-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['platform-tenant-detail'] });
    },
    onError: (err: Error) => setStatusBanner({ tone: 'rose', text: err.message }),
  });

  const createTeamMutation = useMutation({
    mutationFn: async () => {
      if (!activeTenantId) throw new Error('Select a hospital tenant first.');
      const { data, error } = await wellnestApi.POST('/v1/platform/tenants/{facilityId}/care-teams', {
        params: { path: { facilityId: activeTenantId } },
        body: {
          name: teamName.trim(),
          pathway: teamPathway.trim(),
          ...(teamEmail.trim() ? { escalationEmail: teamEmail.trim() } : {}),
        },
      });
      if (error || !data) throw new Error('Could not create care team.');
      return data;
    },
    onSuccess: (team) => {
      setTeamName('');
      setTeamEmail('');
      setStatusBanner({ tone: 'teal', text: `Created care team "${team.name}".` });
      void queryClient.invalidateQueries({ queryKey: ['platform-tenant-detail', activeTenantId] });
      void queryClient.invalidateQueries({ queryKey: ['platform-overview'] });
    },
    onError: (err: Error) => setStatusBanner({ tone: 'rose', text: err.message }),
  });

  const createStaffMutation = useMutation({
    mutationFn: async () => {
      if (!activeTenantId) throw new Error('Select a hospital tenant first.');
      const { data, error } = await wellnestApi.POST('/v1/platform/tenants/{facilityId}/staff', {
        params: { path: { facilityId: activeTenantId } },
        body: {
          displayName: staffName.trim(),
          email: staffEmail.trim(),
          role: staffRole,
          initialPassword: staffPassword,
        },
      });
      if (error || !data) {
        throw new Error((error as { message?: string })?.message ?? 'Could not provision staff account.');
      }
      return data;
    },
    onSuccess: (res) => {
      setStaffName('');
      setStaffEmail('');
      setStaffPassword('');
      setCredentialNotice({
        facilitySlug: res.facilitySlug,
        email: res.email,
        displayName: res.displayName,
        role: res.role,
        mfaSecret: res.mfaSecret,
        otpauthUrl: res.otpauthUrl,
      });
      setStatusBanner({
        tone: 'teal',
        text: `Provisioned ${res.role} account for ${res.email} with fresh TOTP MFA secret.`,
      });
      void queryClient.invalidateQueries({ queryKey: ['platform-tenant-detail', activeTenantId] });
      void queryClient.invalidateQueries({ queryKey: ['platform-overview'] });
    },
    onError: (err: Error) => setStatusBanner({ tone: 'rose', text: err.message }),
  });

  const updateStaffStatusMutation = useMutation({
    mutationFn: async (params: { staffId: string; status: 'ACTIVE' | 'SUSPENDED' }) => {
      const { error } = await wellnestApi.POST(
        '/v1/platform/tenants/{facilityId}/staff/{staffId}/status',
        {
          params: { path: { facilityId: activeTenantId!, staffId: params.staffId } },
          body: { status: params.status },
        },
      );
      if (error) throw new Error((error as { message?: string })?.message ?? 'Status update failed.');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['platform-tenant-detail', activeTenantId] });
    },
    onError: (err: Error) => setStatusBanner({ tone: 'rose', text: err.message }),
  });

  const rotateMfaMutation = useMutation({
    mutationFn: async (staffId: string) => {
      const { data, error } = await wellnestApi.POST(
        '/v1/platform/tenants/{facilityId}/staff/{staffId}/reset-mfa',
        { params: { path: { facilityId: activeTenantId!, staffId } } },
      );
      if (error || !data) throw new Error('Could not rotate MFA key.');
      return data;
    },
    onSuccess: (res) => {
      setCredentialNotice({
        facilitySlug: res.facilitySlug,
        email: res.email,
        mfaSecret: res.mfaSecret,
        otpauthUrl: res.otpauthUrl,
      });
      setStatusBanner({ tone: 'teal', text: `Rotated TOTP MFA secret for ${res.email}.` });
    },
    onError: (err: Error) => setStatusBanner({ tone: 'rose', text: err.message }),
  });

  const provisionPilotMutation = useMutation({
    mutationFn: async (pilotId: string) => {
      const { data, error } = await wellnestApi.POST('/v1/platform/pilot-requests/{id}/provision', {
        params: { path: { id: pilotId } },
        body: {
          slug: pilotSlug.trim().toLowerCase(),
          emergencyPhone: pilotPhone.trim(),
          afterHoursRoute: pilotRoute.trim(),
          initialAdminPassword: pilotPassword,
        },
      });
      if (error || !data) {
        throw new Error((error as { message?: string })?.message ?? 'Could not provision pilot tenant.');
      }
      return data;
    },
    onSuccess: (res) => {
      setProvisionPilotId(null);
      setPilotSlug('');
      setPilotPassword('');
      setSelectedTenantId(res.facility.id);
      setStatusBanner({
        tone: 'teal',
        text: `Converted pilot request into live tenant "${res.facility.name}" (${res.facility.slug}).`,
      });
      if (res.initialAdmin) {
        setCredentialNotice({
          facilitySlug: res.facility.slug,
          email: res.initialAdmin.email,
          displayName: res.initialAdmin.displayName,
          role: res.initialAdmin.role,
          mfaSecret: res.initialAdmin.mfaSecret,
          otpauthUrl: res.initialAdmin.otpauthUrl,
        });
      }
      void queryClient.invalidateQueries({ queryKey: ['platform-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['platform-tenant-detail'] });
    },
    onError: (err: Error) => setStatusBanner({ tone: 'rose', text: err.message }),
  });

  const archivePilotMutation = useMutation({
    mutationFn: async (pilotId: string) => {
      const { error } = await wellnestApi.POST('/v1/platform/pilot-requests/{id}/archive', {
        params: { path: { id: pilotId } },
      });
      if (error) throw new Error('Could not archive pilot request.');
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['platform-overview'] }),
  });

  if (!isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f1f5f9] text-sm text-[#64748b]">
        Loading Platform Super-Admin Console...
      </div>
    );
  }

  if (session && session.actor.kind === 'STAFF' && !isSystemAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#f1f5f9] px-4">
        <div className="w-full max-w-md rounded-[9px] border border-[#e2e8f0] bg-white p-7 shadow-sm">
          <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#f0fdfa] text-[#0f766e]">
            <Terminal className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="font-heading text-2xl font-semibold text-[#0f172a]">
            Platform Super-Admin (`SYSTEM_ADMIN`) Required
          </h1>
          <p className="mt-2 text-sm text-[#475569]">
            You are signed in as facility staff (<strong>{session.actor.staffRole}</strong>). Multi-tenant
            hospital provisioning requires a <strong>SYSTEM_ADMIN</strong> session.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href={session.actor.staffRole === 'FACILITY_ADMIN' ? '/governance' : '/clinician'}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[7px] bg-[#0f766e] px-5 text-sm font-semibold text-white hover:bg-[#0d625b]"
            >
              Open Facility Console
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[7px] border border-[#e2e8f0] bg-white px-4 text-sm font-medium text-[#475569] hover:text-[#0f172a]"
            >
              Back to Home
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[7px] border border-[#e2e8f0] bg-white px-4 text-sm font-medium text-[#475569] hover:text-[#0f172a]"
            >
              Sign In as Super Admin
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isSystemAdmin || !session) {
    return (
      <AuthSplitShell
        eyebrow="PLATFORM SUPER-ADMIN"
        headlineLine1="Multi-tenant"
        headlineLine2="platform control."
        subtitle="Provision hospital facilities, clinical teams, MFA-enforced staff rosters, and review pilot inquiries across tenants."
        highlights={['SYSTEM_ADMIN MFA enforced', 'Cross-tenant governance']}
        topAction={{
          label: 'Hospital staff console',
          href: '/login?mode=staff',
        }}
        footerExtraLink={{ label: 'Patient portal', href: '/login' }}
        backToLanding
      >
        <div className="space-y-4">
          {session && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#f59e0b]/40 bg-[#fffbeb] px-3.5 py-2.5 text-xs text-[#92400e]">
              <span>
                Signed in as <strong>{session.actor.fullName}</strong> (not a Platform Super-Admin).
              </span>
              <Link
                href={session.actor.kind === 'STAFF' ? '/clinician' : '/patient'}
                className="font-semibold text-[#0F766E] hover:underline"
              >
                &larr; Back to {session.actor.kind === 'STAFF' ? 'Clinician Console' : 'Patient Portal'}
              </Link>
            </div>
          )}
          <StaffMfaAuthCard variant="SUPER_ADMIN" stayOnSuccess />
        </div>
      </AuthSplitShell>
    );
  }

  const telemetry = overviewQuery.data?.telemetry;
  const pilotRequests = overviewQuery.data?.pilotRequests ?? [];
  const filteredTenants = tenants.filter((t) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q);
  });

  function handleCreateTenantSubmit(e: FormEvent) {
    e.preventDefault();
    createTenantMutation.mutate();
  }

  function handleCreateTeam(e: FormEvent) {
    e.preventDefault();
    createTeamMutation.mutate();
  }

  function handleCreateStaff(e: FormEvent) {
    e.preventDefault();
    createStaffMutation.mutate();
  }

  function handleProvisionPilot(e: FormEvent) {
    e.preventDefault();
    if (!provisionPilotId) return;
    provisionPilotMutation.mutate(provisionPilotId);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f1f5f9] text-[#0f172a]">
      {/* Platform Super-Admin Header */}
      <header className="flex min-h-[72px] w-full flex-wrap items-center gap-4 bg-[#0f172a] px-4 py-3 text-white sm:px-8">
        <Link href="/" className="flex items-center gap-2 whitespace-nowrap">
          <span className="text-[24px] font-bold leading-none text-[#5eead4]" aria-hidden="true">
            ✚
          </span>
          <span className="font-heading text-[22px] font-semibold tracking-tight text-white">
            Wellnest
          </span>
        </Link>

        <span className="rounded-[6px] bg-[#1e293b] px-2.5 py-1.5 text-[11px] font-medium tracking-[0.04em] text-[#cbd5e1] sm:text-[12px]">
          {`PLATFORM CONTROL PLANE  /  SYSTEM_ADMIN (MULTI-TENANT)`}
        </span>

        <div className="ml-auto flex flex-wrap items-center gap-3">
          <span className="hidden items-center gap-1.5 rounded-[6px] bg-[#134e4a] px-2.5 py-1.5 text-[12px] font-medium text-[#99f6e4] sm:inline-flex">
            ✓ Root MFA Verified
          </span>
          <Link
            href="/governance"
            className="rounded-[6px] border border-white/20 px-2.5 py-1.5 text-xs font-medium text-[#e2e8f0] hover:bg-[#1e293b]"
          >
            Audit Ledger (/governance)
          </Link>
          <Link
            href="/clinician"
            className="rounded-[6px] border border-white/20 px-2.5 py-1.5 text-xs font-medium text-[#e2e8f0] hover:bg-[#1e293b]"
          >
            Clinician Queue (/clinician)
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#1e293b] px-2.5 py-1.5 text-xs font-medium text-[#fca5a5] hover:bg-[#334155]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      {/* Primary Navigation */}
      <nav className="flex min-h-[56px] w-full flex-wrap items-center gap-2 border-b border-[#e2e8f0] bg-white px-4 py-2 sm:gap-5 sm:px-8">
        {(
          [
            { id: 'TENANTS', label: `Hospital Tenants (${tenants.length})` },
            { id: 'DIRECTORY', label: 'Teams & Staff Provisioning' },
            {
              id: 'PILOTS',
              label: `Pilot Requests (${telemetry?.pendingPilotRequests ?? 0})`,
            },
            { id: 'SYSOPS', label: 'Platform & System Ops' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-[6px] px-3 py-2 text-[14px] transition-colors ${
              activeTab === tab.id
                ? 'bg-[#f0fdfa] font-semibold text-[#0f766e]'
                : 'font-medium text-[#475569] hover:bg-[#f8fafc] hover:text-[#0f172a]'
            }`}
          >
            {tab.label}
          </button>
        ))}

        <div className="ml-auto flex items-center gap-2 text-xs">
          <span
            className={
              telemetry?.databaseStatus === 'up' ? 'text-[#0f766e]' : 'text-[#be123c]'
            }
          >
            ● DB {telemetry?.databaseStatus ?? 'checking'}
          </span>
          <span className="text-[#cbd5e1]">|</span>
          <span
            className={
              telemetry?.redisStatus === 'up' ? 'text-[#0f766e]' : 'text-[#b45309]'
            }
          >
            ● Redis {telemetry?.redisStatus ?? 'checking'}
          </span>
        </div>
      </nav>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 px-4 py-6 sm:px-8 sm:py-8">
        {statusBanner && (
          <div
            className={`flex items-center justify-between rounded-[8px] border px-4 py-3 text-xs font-medium ${
              statusBanner.tone === 'teal'
                ? 'border-[#99d4cb] bg-[#f0fdfa] text-[#0f766e]'
                : 'border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {statusBanner.text}
            </span>
            <button type="button" onClick={() => setStatusBanner(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {credentialNotice && (
          <ProvisionedCredentialsBanner
            credential={credentialNotice}
            onDismiss={() => setCredentialNotice(null)}
          />
        )}

        {/* TAB 1: TENANTS */}
        {activeTab === 'TENANTS' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.06em] text-[#64748b]">
                  MULTI-TENANT PLATFORM / SYSTEM CONTROL PLANE
                </p>
                <h1 className="font-heading text-[28px] font-semibold text-[#0f172a]">
                  Hospital tenants &amp; isolation registry
                </h1>
                <p className="text-[14px] text-[#64748b]">
                  Create isolated hospital tenants, configure duty routing, and provision staff MFA.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateTenantOpen(true)}
                className="inline-flex min-h-[43px] items-center gap-1.5 rounded-[7px] bg-[#0f766e] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#0d625b]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create Hospital Tenant</span>
              </button>
            </div>

            {/* Platform Telemetry KPIs */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-[9px] border border-[#e2e8f0] bg-white p-5">
                <p className="font-heading text-[30px] font-semibold text-[#0f766e]">
                  {telemetry?.totalFacilities ?? 0}
                </p>
                <p className="mt-1 text-[13px] font-semibold text-[#0f172a]">Hospital Tenants</p>
                <p className="text-[11px] text-[#64748b]">PostgreSQL RLS isolated</p>
              </div>
              <div className="rounded-[9px] border border-[#e2e8f0] bg-white p-5">
                <p className="font-heading text-[30px] font-semibold text-[#0f172a]">
                  {telemetry?.totalStaffUsers ?? 0}
                </p>
                <p className="mt-1 text-[13px] font-semibold text-[#0f172a]">Staff Accounts</p>
                <p className="text-[11px] text-[#64748b]">Mandatory TOTP MFA enforced</p>
              </div>
              <div className="rounded-[9px] border border-[#e2e8f0] bg-white p-5">
                <p className="font-heading text-[30px] font-semibold text-[#0f172a]">
                  {telemetry?.totalPersonalUsers ?? 0}
                </p>
                <p className="mt-1 text-[13px] font-semibold text-[#0f172a]">
                  Personal Mode Accounts
                </p>
                <p className="text-[11px] text-[#64748b]">
                  {telemetry?.totalPatientLinks ?? 0} hospital links
                </p>
              </div>
              <div className="rounded-[9px] border border-[#e2e8f0] bg-white p-5">
                <p className="font-heading text-[30px] font-semibold text-[#b45309]">
                  {telemetry?.pendingPilotRequests ?? 0}
                </p>
                <p className="mt-1 text-[13px] font-semibold text-[#0f172a]">Pilot Inquiries</p>
                <p className="text-[11px] text-[#64748b]">Ready for 1-click onboarding</p>
              </div>
            </div>

            {/* Tenants Registry Table */}
            <section className="overflow-hidden rounded-[9px] border border-[#e2e8f0] bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e8f0] p-4">
                <h2 className="font-heading text-base font-semibold text-[#0f172a]">
                  Provisioned Tenants
                </h2>
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter by hospital name or slug..."
                  className="h-9 w-full rounded-[6px] border border-[#cbd5e1] px-3 text-xs sm:w-72"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-[10px] font-semibold text-[#64748b]">
                      <th className="px-5 py-3">HOSPITAL / SLUG</th>
                      <th className="px-4 py-3">EMERGENCY &amp; DUTY ROUTE</th>
                      <th className="px-4 py-3">STAFF / TEAMS</th>
                      <th className="px-4 py-3">EPISODES / SLA</th>
                      <th className="px-4 py-3">AUDIT EVENTS</th>
                      <th className="px-4 py-3">STATUS</th>
                      <th className="px-5 py-3">ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e8f0]">
                    {filteredTenants.map((tenant) => (
                      <tr key={tenant.id} className="hover:bg-[#f8fafc]">
                        <td className="px-5 py-4">
                          <p className="text-[14px] font-semibold text-[#0f172a]">{tenant.name}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-[#0f766e]">
                            slug: {tenant.slug}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-xs text-[#334155]">
                          <p className="font-mono font-semibold">{tenant.emergencyPhone}</p>
                          <p className="text-[11px] text-[#64748b]">{tenant.afterHoursRoute}</p>
                        </td>
                        <td className="px-4 py-4 text-xs text-[#0f172a]">
                          <p>
                            {tenant.activeStaffCount}/{tenant.staffCount} staff active
                          </p>
                          <p className="text-[11px] text-[#64748b]">
                            {tenant.careTeamCount} care teams
                          </p>
                        </td>
                        <td className="px-4 py-4 font-mono text-xs text-[#0f172a]">
                          <p>{tenant.episodeCount} episodes</p>
                          <p className="text-[11px] text-[#b45309]">
                            {tenant.openQuestionsCount} open SLA
                          </p>
                        </td>
                        <td className="px-4 py-4 font-mono text-xs text-[#475569]">
                          {tenant.auditEventsCount} logged
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`rounded-[5px] px-2.5 py-1 text-[11px] font-medium ${
                              tenant.suspended
                                ? 'bg-[#ffe4e6] text-[#be123c]'
                                : 'bg-[#ccfbf1] text-[#0f766e]'
                            }`}
                          >
                            {tenant.suspended ? 'Suspended' : 'Active'}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedTenantId(tenant.id);
                                setActiveTab('DIRECTORY');
                              }}
                              className="rounded-[6px] border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0f766e] hover:bg-[#f0fdfa]"
                            >
                              Manage Staff →
                            </button>
                            <button
                              type="button"
                              disabled={toggleSuspendMutation.isPending}
                              onClick={() =>
                                toggleSuspendMutation.mutate({
                                  facilityId: tenant.id,
                                  suspended: !tenant.suspended,
                                })
                              }
                              className="rounded-[6px] border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#475569] hover:text-[#be123c]"
                            >
                              {tenant.suspended ? 'Reactivate' : 'Suspend'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: TEAMS & STAFF DIRECTORY */}
        {activeTab === 'DIRECTORY' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <button
                  type="button"
                  onClick={() => setActiveTab('TENANTS')}
                  className="mb-2 inline-flex items-center gap-1.5 rounded-[6px] border border-[#e2e8f0] bg-white px-2.5 py-1 text-xs font-semibold text-[#475569] transition-colors hover:border-[#0f766e] hover:text-[#0f766e]"
                >
                  &larr; Back to Tenants
                </button>
                <p className="text-[10px] font-semibold tracking-[0.06em] text-[#64748b]">
                  CROSS-TENANT DIRECTORY PROVISIONING
                </p>
                <h1 className="font-heading text-[26px] font-semibold text-[#0f172a]">
                  Care teams &amp; MFA staff accounts
                </h1>
              </div>

              <label className="flex items-center gap-2 rounded-[8px] border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-medium text-[#334155]">
                <Building2 className="h-4 w-4 text-[#0f766e]" aria-hidden="true" />
                <span>Target Tenant:</span>
                <select
                  value={activeTenantId ?? ''}
                  onChange={(e) => setSelectedTenantId(e.target.value)}
                  className="bg-transparent font-semibold text-[#0f172a] focus:outline-none"
                >
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.slug})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {tenantDetailQuery.data && (
              <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
                {/* Care Teams Pane */}
                <section className="space-y-4 rounded-[9px] border border-[#e2e8f0] bg-white p-5">
                  <h2 className="font-heading text-base font-semibold text-[#0f172a]">
                    Care Teams ({tenantDetailQuery.data.careTeams.length})
                  </h2>

                  <form onSubmit={handleCreateTeam} className="space-y-2.5 rounded-[8px] bg-[#f8fafc] p-3.5">
                    <input
                      required
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="Care team name (e.g. Cardiology Post-Op)"
                      className="h-9 w-full rounded border border-[#cbd5e1] bg-white px-2.5 text-xs"
                    />
                    <input
                      required
                      value={teamPathway}
                      onChange={(e) => setTeamPathway(e.target.value)}
                      placeholder="Clinical pathway"
                      className="h-9 w-full rounded border border-[#cbd5e1] bg-white px-2.5 text-xs"
                    />
                    <input
                      type="email"
                      value={teamEmail}
                      onChange={(e) => setTeamEmail(e.target.value)}
                      placeholder="Escalation desk email (optional)"
                      className="h-9 w-full rounded border border-[#cbd5e1] bg-white px-2.5 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={createTeamMutation.isPending}
                      className="w-full rounded-[6px] bg-[#0f766e] py-2 text-xs font-semibold text-white hover:bg-[#0d625b]"
                    >
                      + Add Care Team
                    </button>
                  </form>

                  <div className="space-y-2">
                    {tenantDetailQuery.data.careTeams.map((team) => (
                      <div
                        key={team.id}
                        className="rounded-[8px] border border-[#e2e8f0] p-3 text-xs"
                      >
                        <p className="font-semibold text-[#0f172a]">{team.name}</p>
                        <p className="mt-0.5 text-[11px] text-[#64748b]">{team.pathway}</p>
                        {team.escalationEmail && (
                          <p className="mt-0.5 font-mono text-[10px] text-[#0f766e]">
                            {team.escalationEmail}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>

                {/* Staff Provisioning Pane */}
                <section className="space-y-5 rounded-[9px] border border-[#e2e8f0] bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-heading text-base font-semibold text-[#0f172a]">
                      Staff Accounts ({tenantDetailQuery.data.staffMembers.length})
                    </h2>
                    <span className="font-mono text-xs text-[#64748b]">
                      Login slug: {tenantDetailQuery.data.facility.slug}
                    </span>
                  </div>

                  <form
                    onSubmit={handleCreateStaff}
                    className="grid gap-3 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-4 sm:grid-cols-2 lg:grid-cols-5"
                  >
                    <input
                      required
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      placeholder="Display name (e.g. Dr. Mehta)"
                      className="h-9 rounded border border-[#cbd5e1] bg-white px-2.5 text-xs"
                    />
                    <input
                      required
                      type="email"
                      value={staffEmail}
                      onChange={(e) => setStaffEmail(e.target.value)}
                      placeholder="Work email"
                      className="h-9 rounded border border-[#cbd5e1] bg-white px-2.5 text-xs"
                    />
                    <select
                      value={staffRole}
                      onChange={(e) => setStaffRole(e.target.value as StaffRole)}
                      className="h-9 rounded border border-[#cbd5e1] bg-white px-2 text-xs"
                    >
                      {STAFF_ROLE_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    <input
                      required
                      minLength={10}
                      type="password"
                      value={staffPassword}
                      onChange={(e) => setStaffPassword(e.target.value)}
                      placeholder="Initial password (min 10 chars)"
                      className="h-9 rounded border border-[#cbd5e1] bg-white px-2.5 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={createStaffMutation.isPending}
                      className="h-9 rounded-[6px] bg-[#0f766e] px-3 text-xs font-semibold text-white hover:bg-[#0d625b]"
                    >
                      {createStaffMutation.isPending ? 'Creating...' : '+ Provision Staff'}
                    </button>
                  </form>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-[10px] font-semibold text-[#64748b]">
                          <th className="px-3 py-2.5">STAFF MEMBER</th>
                          <th className="px-3 py-2.5">ROLE</th>
                          <th className="px-3 py-2.5">STATUS</th>
                          <th className="px-3 py-2.5">ACTIONS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e2e8f0]">
                        {tenantDetailQuery.data.staffMembers.map((member) => (
                          <tr key={member.id}>
                            <td className="px-3 py-3">
                              <p className="font-semibold text-[#0f172a]">{member.displayName}</p>
                              <p className="font-mono text-[11px] text-[#64748b]">
                                {member.email ?? 'No email'}
                              </p>
                            </td>
                            <td className="px-3 py-3 font-mono text-[11px] text-[#0f766e]">
                              {member.role}
                            </td>
                            <td className="px-3 py-3">
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                                  member.status === 'ACTIVE'
                                    ? 'bg-[#ccfbf1] text-[#0f766e]'
                                    : 'bg-[#ffe4e6] text-[#be123c]'
                                }`}
                              >
                                {member.status}
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  disabled={rotateMfaMutation.isPending}
                                  onClick={() => rotateMfaMutation.mutate(member.id)}
                                  className="inline-flex items-center gap-1 rounded border border-[#e2e8f0] px-2 py-1 text-[11px] font-medium text-[#334155] hover:bg-[#f8fafc]"
                                >
                                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                                  <span>Rotate MFA Key</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={updateStaffStatusMutation.isPending}
                                  onClick={() =>
                                    updateStaffStatusMutation.mutate({
                                      staffId: member.id,
                                      status: member.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                                    })
                                  }
                                  className="rounded border border-[#e2e8f0] px-2 py-1 text-[11px] font-medium text-[#475569] hover:text-[#be123c]"
                                >
                                  {member.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PILOT REQUESTS */}
        {activeTab === 'PILOTS' && (
          <div className="space-y-4 rounded-[9px] border border-[#e2e8f0] bg-white p-6">
            <div>
              <h2 className="font-heading text-xl font-semibold text-[#0f172a]">
                Hospital Pilot Requests (/pilot-request)
              </h2>
              <p className="text-xs text-[#64748b]">
                Approve qualified hospital inquiries and provision their isolated tenant &amp;
                initial Facility Admin in one click.
              </p>
            </div>

            {pilotRequests.length === 0 ? (
              <p className="rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-6 text-center text-xs text-[#64748b]">
                No hospital pilot requests submitted yet. Inquiries submitted via{' '}
                <code>/pilot-request</code> appear here.
              </p>
            ) : (
              <div className="divide-y divide-[#e2e8f0]">
                {pilotRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-4"
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[#0f172a]">{req.hospitalName}</p>
                      <p className="text-xs text-[#475569]">
                        Pathway: <strong>{req.pathway}</strong> · Lead: {req.safetyLeadName} (
                        <span className="font-mono">{req.safetyLeadWorkEmail}</span>)
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                          req.status === 'PROVISIONED'
                            ? 'bg-[#ccfbf1] text-[#0f766e]'
                            : req.status === 'ARCHIVED'
                              ? 'bg-[#f1f5f9] text-[#64748b]'
                              : 'bg-[#fef3c7] text-[#92400e]'
                        }`}
                      >
                        {req.status}
                      </span>

                      {req.status === 'NEW' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const suggestedSlug = req.hospitalName
                                .toLowerCase()
                                .replace(/[^a-z0-9]+/g, '-')
                                .replace(/^-|-$/g, '')
                                .slice(0, 40);
                              setPilotSlug(suggestedSlug || 'hospital-pilot');
                              setProvisionPilotId(req.id);
                            }}
                            className="rounded-[6px] bg-[#0f766e] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0d625b]"
                          >
                            Provision Tenant →
                          </button>
                          <button
                            type="button"
                            onClick={() => archivePilotMutation.mutate(req.id)}
                            className="rounded-[6px] border border-[#e2e8f0] px-2.5 py-1.5 text-xs font-medium text-[#64748b]"
                          >
                            Archive
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: PLATFORM & SYSTEM OPS */}
        {activeTab === 'SYSOPS' && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-[9px] border border-[#e2e8f0] bg-white p-4">
                <p className="text-[11px] font-semibold text-[#64748b]">HASH-CHAINED AUDIT EVENTS</p>
                <p className="font-heading mt-1 text-2xl font-semibold text-[#0f766e]">
                  {telemetry?.totalAuditEvents ?? 0}
                </p>
              </div>
              <div className="rounded-[9px] border border-[#e2e8f0] bg-white p-4">
                <p className="text-[11px] font-semibold text-[#64748b]">DISCHARGE DOCUMENTS</p>
                <p className="font-heading mt-1 text-2xl font-semibold text-[#0f172a]">
                  {telemetry?.totalDocuments ?? 0}
                </p>
              </div>
              <div className="rounded-[9px] border border-[#e2e8f0] bg-white p-4">
                <p className="text-[11px] font-semibold text-[#64748b]">OUTBOUND ZERO-PHI ALERTS</p>
                <p className="font-heading mt-1 text-2xl font-semibold text-[#0f172a]">
                  {telemetry?.totalNotifications ?? 0}
                </p>
              </div>
              <div className="rounded-[9px] border border-[#e2e8f0] bg-white p-4">
                <p className="text-[11px] font-semibold text-[#64748b]">FHIR / ABDM WEBHOOKS</p>
                <p className="font-heading mt-1 text-2xl font-semibold text-[#0f766e]">
                  {telemetry?.totalIntegrationEvents ?? 0}
                </p>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <section className="space-y-3 rounded-[9px] border border-[#e2e8f0] bg-white p-6">
                <div className="flex items-center gap-2 text-[#0f766e]">
                  <Database className="h-5 w-5" aria-hidden="true" />
                  <h2 className="font-heading text-lg font-semibold text-[#0f172a]">
                    Security &amp; Worker Infrastructure
                  </h2>
                </div>
                <ul className="space-y-2 text-xs text-[#334155]">
                  <li>
                    • <strong>Database Status:</strong> {telemetry?.databaseStatus ?? 'unknown'} ·{' '}
                    <strong>Redis / BullMQ:</strong> {telemetry?.redisStatus ?? 'unknown'}
                  </li>
                  <li>
                    • <strong>SMTP Delivery Relay:</strong>{' '}
                    {process.env.NODE_ENV === 'production' &&
                    (!telemetry?.smtpEndpoint || telemetry.smtpEndpoint.startsWith('127.0.0.1')) ? (
                      <span>TLS Encrypted Outbound Relay</span>
                    ) : (
                      <>
                        <code>{telemetry?.smtpEndpoint ?? '127.0.0.1:1025'}</code>{' '}
                        {telemetry?.smtpEndpoint?.startsWith('127.0.0.1')
                          ? '(Mailpit in local dev)'
                          : '(SMTP TLS Relay)'}
                      </>
                    )}
                  </li>
                  <li>
                    • <strong>Object Storage Pipeline:</strong>{' '}
                    {telemetry?.objectStorageMode ?? 'Local Encrypted Store'}
                  </li>
                  <li>
                    • <strong>Clinical RLS:</strong> Enforced on{' '}
                    <code>care_episodes</code>, <code>care_plans</code>, <code>care_plan_versions</code>,{' '}
                    <code>medication_statements</code>, <code>tasks</code>, <code>questions</code>, and{' '}
                    <code>audit_events</code>.
                  </li>
                  <li>
                    • <strong>Audit Immutability:</strong> Append-only database trigger blocks{' '}
                    <code>UPDATE/DELETE</code> on audit events; HMAC-SHA256 chained per tenant.
                  </li>
                  <li>
                    • <strong>Zero Cross-Tenant PHI Exposure:</strong> Platform telemetry computes only
                    per-tenant aggregate counts without returning patient records.
                  </li>
                </ul>
              </section>

            <section className="space-y-3 rounded-[9px] border border-[#e2e8f0] bg-white p-6">
              <div className="flex items-center gap-2 text-[#0f766e]">
                <Users className="h-5 w-5" aria-hidden="true" />
                <h2 className="font-heading text-lg font-semibold text-[#0f172a]">
                  Cross-Portal Quick Navigation
                </h2>
              </div>
              <div className="flex flex-wrap gap-2.5 text-xs">
                <Link
                  href="/clinician"
                  className="rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 font-semibold text-[#0f172a] hover:bg-[#f0fdfa]"
                >
                  Open Clinician Console (/clinician)
                </Link>
                <Link
                  href="/governance"
                  className="rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 font-semibold text-[#0f172a] hover:bg-[#f0fdfa]"
                >
                  Open Facility Audit Ledger (/governance)
                </Link>
                <Link
                  href="/patient"
                  className="rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 font-semibold text-[#0f172a] hover:bg-[#f0fdfa]"
                >
                  Open Patient Portal (/patient)
                </Link>
                <Link
                  href="/pilot-request"
                  className="rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 font-semibold text-[#0f172a] hover:bg-[#f0fdfa]"
                >
                  Open Public Pilot Inquiry Form
                </Link>
              </div>
            </section>
            </div>
          </div>
        )}
      </main>

      {/* Modal 1: Create Hospital Tenant */}
      {createTenantOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[rgba(15,23,42,0.48)] p-4"
        >
          <div className="w-full max-w-xl rounded-[8px] border border-[#e2e8f0] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.06em] text-[#0f766e]">
                  MULTI-TENANT ONBOARDING
                </p>
                <h2 className="mt-1 font-heading text-lg font-semibold">
                  Provision new hospital tenant
                </h2>
              </div>
              <button type="button" onClick={() => setCreateTenantOpen(false)}>
                <X className="h-4 w-4 text-[#64748b]" />
              </button>
            </div>

            <form onSubmit={handleCreateTenantSubmit} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs font-medium">
                  <span>Hospital / Facility Name</span>
                  <input
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Apollo Metro Care Hospital"
                    className="h-9 w-full rounded border border-[#cbd5e1] px-2.5 text-xs"
                  />
                </label>
                <label className="block space-y-1 text-xs font-medium">
                  <span>Unique URL Slug (used at Staff Login)</span>
                  <input
                    required
                    value={newSlug}
                    onChange={(e) => setNewSlug(e.target.value)}
                    placeholder="apollo-metro"
                    className="h-9 w-full rounded border border-[#cbd5e1] px-2.5 font-mono text-xs"
                  />
                </label>
                <label className="block space-y-1 text-xs font-medium">
                  <span>Emergency Phone</span>
                  <input
                    required
                    value={newEmergencyPhone}
                    onChange={(e) => setNewEmergencyPhone(e.target.value)}
                    className="h-9 w-full rounded border border-[#cbd5e1] px-2.5 font-mono text-xs"
                  />
                </label>
                <label className="block space-y-1 text-xs font-medium">
                  <span>After-Hours Escalation Route</span>
                  <input
                    required
                    value={newAfterHours}
                    onChange={(e) => setNewAfterHours(e.target.value)}
                    className="h-9 w-full rounded border border-[#cbd5e1] px-2.5 text-xs"
                  />
                </label>
                <label className="block space-y-1 text-xs font-medium">
                  <span>Primary Clinical Pathway</span>
                  <input
                    required
                    value={newPathway}
                    onChange={(e) => setNewPathway(e.target.value)}
                    className="h-9 w-full rounded border border-[#cbd5e1] px-2.5 text-xs"
                  />
                </label>
                <label className="block space-y-1 text-xs font-medium">
                  <span>Default Care Team Name</span>
                  <input
                    required
                    value={newTeamName}
                    onChange={(e) => setNewTeamName(e.target.value)}
                    className="h-9 w-full rounded border border-[#cbd5e1] px-2.5 text-xs"
                  />
                </label>
              </div>

              <div className="space-y-2 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
                <p className="text-[11px] font-semibold text-[#0f766e]">
                  Optional: Provision First Facility Admin (generates MFA key automatically)
                </p>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <input
                    value={initAdminName}
                    onChange={(e) => setInitAdminName(e.target.value)}
                    placeholder="Admin Name"
                    className="h-9 rounded border border-[#cbd5e1] bg-white px-2.5 text-xs"
                  />
                  <input
                    type="email"
                    value={initAdminEmail}
                    onChange={(e) => setInitAdminEmail(e.target.value)}
                    placeholder="admin@hospital.org"
                    className="h-9 rounded border border-[#cbd5e1] bg-white px-2.5 text-xs"
                  />
                  <input
                    type="password"
                    minLength={10}
                    value={initAdminPassword}
                    onChange={(e) => setInitAdminPassword(e.target.value)}
                    placeholder="Password (>= 10 chars)"
                    className="h-9 rounded border border-[#cbd5e1] bg-white px-2.5 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateTenantOpen(false)}
                  className="rounded-[6px] border border-[#e2e8f0] px-3.5 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createTenantMutation.isPending}
                  className="rounded-[6px] bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d625b]"
                >
                  {createTenantMutation.isPending ? 'Provisioning...' : 'Create Hospital Tenant'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Provision Pilot Request into Live Tenant */}
      {provisionPilotId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(15,23,42,0.48)] p-4"
        >
          <div className="w-full max-w-md rounded-[8px] border border-[#e2e8f0] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2 text-[#0f766e]">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                <h2 className="font-heading text-lg font-semibold text-[#0f172a]">
                  Approve &amp; Provision Tenant
                </h2>
              </div>
              <button type="button" onClick={() => setProvisionPilotId(null)}>
                <X className="h-4 w-4 text-[#64748b]" />
              </button>
            </div>

            <form onSubmit={handleProvisionPilot} className="mt-4 space-y-3">
              <label className="block space-y-1 text-xs font-medium">
                <span>Facility Slug</span>
                <input
                  required
                  value={pilotSlug}
                  onChange={(e) => setPilotSlug(e.target.value)}
                  className="h-9 w-full rounded border border-[#cbd5e1] px-2.5 font-mono text-xs"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium">
                <span>Emergency Phone</span>
                <input
                  required
                  value={pilotPhone}
                  onChange={(e) => setPilotPhone(e.target.value)}
                  className="h-9 w-full rounded border border-[#cbd5e1] px-2.5 font-mono text-xs"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium">
                <span>After-Hours Route</span>
                <input
                  required
                  value={pilotRoute}
                  onChange={(e) => setPilotRoute(e.target.value)}
                  className="h-9 w-full rounded border border-[#cbd5e1] px-2.5 text-xs"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium">
                <span>Initial Facility Admin Password (min 10 chars)</span>
                <input
                  required
                  minLength={10}
                  type="password"
                  value={pilotPassword}
                  onChange={(e) => setPilotPassword(e.target.value)}
                  className="h-9 w-full rounded border border-[#cbd5e1] px-2.5 text-xs"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProvisionPilotId(null)}
                  className="rounded border border-[#e2e8f0] px-3 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={provisionPilotMutation.isPending}
                  className="rounded bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white"
                >
                  {provisionPilotMutation.isPending ? 'Provisioning...' : 'Provision Tenant →'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
