import { apiClient } from '@/app/core/api/client';

export interface LobbyEnrollment {
  id: number;
  enrollment_status: string;
  state: string;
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
