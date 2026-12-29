import { apiClient } from '@/app/core/api/client';

export interface LobbyEnrollment {
  period_id: number;
  id: number;
  enrollment_status: string;
  state: string;
  placement_id: number | null;
  institutional_configuration_ready: boolean;
  placement_academic_setup_available: boolean;
  teaching_environment_ready: boolean;
  [key: string]: unknown;
}

export interface Lobby {
  organization_id: number;
  mode: 'ADMISSION_ONLY';
  enrollments: LobbyEnrollment[];
  placement_academic_setup_available: boolean;
  teaching_environment_ready: boolean;
}

export async function getLobby(): Promise<Lobby> {
  const response = await apiClient.get<Lobby>('/teaching-practice/lobby/');
  return response.data;
}

export interface TPPeriod { id: number; code: string; name: string; status: string; starts_on: string; ends_on: string; configuration_ready: boolean }
export interface TPInvitation { id: number; email: string; expires_at: string; status: string }
export interface TPLink { id: number; period_id: number; expires_at: string; revoked_at: string | null }

export const tpConfigurationAPI = {
  periods: async () => (await apiClient.get<{ periods: TPPeriod[] }>('/teaching-practice/periods/')).data.periods,
  createPeriod: async (data: Pick<TPPeriod, 'code' | 'name' | 'starts_on' | 'ends_on'>) =>
    (await apiClient.post<TPPeriod>('/teaching-practice/periods/', data)).data,
  updatePeriod: async (id: number, data: { status?: string; configuration_ready?: boolean }) =>
    (await apiClient.patch<TPPeriod>(`/teaching-practice/periods/${id}/`, data)).data,
  invitations: async () => (await apiClient.get<{ invitations: TPInvitation[] }>('/teaching-practice/staff/invites/')).data.invitations,
  invite: async (email: string) => (await apiClient.post('/teaching-practice/staff/invites/', { email })).data,
  revokeInvitation: async (id: number) => (await apiClient.post(`/teaching-practice/staff/invites/${id}/revoke/`)).data,
  links: async () => (await apiClient.get<{ links: TPLink[] }>('/teaching-practice/links/')).data.links,
  issueLink: async (period_id: number, expires_in_days: number) =>
    (await apiClient.post<{ enrollment_url: string }>('/teaching-practice/links/', { period_id, expires_in_days })).data,
  revokeLink: async (id: number, reason: string) =>
    (await apiClient.post(`/teaching-practice/links/${id}/revoke/`, { reason })).data,
};
