import { api } from './api';
import { InterviewCatalog } from '../types';

export const catalogService = {
  async getCatalog(): Promise<{ catalog: InterviewCatalog }> {
    const res = await api.get<{ catalog: InterviewCatalog }>('/catalog');
    return res.data;
  }
};

