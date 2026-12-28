import axios from 'axios';

const publicClient = axios.create({ baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api', withCredentials: false, headers: { 'Cache-Control': 'no-store' } });
export type AdmissionAudience = 'staff' | 'student';
export interface AdmissionPreview { organization: { name: string }; audience: string; period?: { name: string; code: string } }
export interface AdmissionCredentials { login_email: string; password: string; institutional_email: string }

export const admissionAPI = {
  preview: async (audience: AdmissionAudience, token: string) =>
    (await publicClient.get<AdmissionPreview>(`/teaching-practice/admissions/${audience}/`, { params: { token } })).data,
  operate: async <T>(audience: AdmissionAudience, operation: 'register' | 'challenge' | 'verify' | 'complete', payload: Record<string, unknown>): Promise<T> =>
    (await publicClient.post<T>(`/teaching-practice/admissions/${audience}/${operation}/`, payload)).data,
};
