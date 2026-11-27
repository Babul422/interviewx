import { api } from './api';
import {
  CandidateProfile,
  ResumeMetadata,
  User,
  InterviewCatalog,
  OnboardingStatusResponse,
  ConfirmOnboardingRequest
} from '../types';

export const profileService = {
  async getProfile(): Promise<CandidateProfile> {
    const res = await api.get<CandidateProfile>('/profile');
    return res.data;
  },

  async getOnboardingStatus(): Promise<OnboardingStatusResponse> {
    const res = await api.get<OnboardingStatusResponse>('/profile/onboarding/status');
    return res.data;
  },

  async confirmOnboarding(data: ConfirmOnboardingRequest): Promise<{ success: boolean; onboardingCompleted: boolean; profile: CandidateProfile }> {
    const res = await api.post('/profile/onboarding/confirm', data);
    return res.data;
  },

  async updateProfile(data: Partial<CandidateProfile>): Promise<CandidateProfile> {
    const res = await api.put<CandidateProfile>('/profile', data);
    return res.data;
  },

  async updateUser(data: { fullName?: string; givenName?: string; showOnLeaderboard?: boolean; phone?: string }): Promise<{ user: User }> {
    const res = await api.patch<{ user: User }>('/users/me', data);
    return res.data;
  },

  async uploadResume(file: File, onUploadProgress?: (progressEvent: any) => void): Promise<ResumeMetadata> {
    const formData = new FormData();
    formData.append('file', file);

    const res = await api.post<ResumeMetadata>('/profile/resume', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      },
      onUploadProgress
    });
    return res.data;
  },

  async deleteResume(): Promise<void> {
    await api.delete('/profile/resume');
  },

  async getCatalog(): Promise<InterviewCatalog> {
    const res = await api.get<InterviewCatalog>('/catalog');
    return res.data;
  }
};

