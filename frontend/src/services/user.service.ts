import { api } from './api';

export interface LeaderboardEntry {
  rank: number;
  id: string;
  name: string;
  avatarUrl?: string;
  rankTier: string;
  points: number;
  isCurrentUser: boolean;
}

export const userService = {
  async getLeaderboard(): Promise<{ leaderboard: LeaderboardEntry[] }> {
    const res = await api.get<{ leaderboard: LeaderboardEntry[] }>('/users/leaderboard');
    return res.data;
  },
  async updateMe(data: { fullName?: string; givenName?: string; showOnLeaderboard?: boolean; phone?: string }) {
    const res = await api.patch('/users/me', data);
    return res.data;
  }
};

