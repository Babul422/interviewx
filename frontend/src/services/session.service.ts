import { api } from './api';
import { InterviewSession, SessionStartRequest, SessionStartResponse } from '../types';

export const sessionService = {
  /**
   * Atomically claims an interview entitlement and initializes a LiveKit WebRTC room.
   */
  async startSession(payload: SessionStartRequest): Promise<SessionStartResponse> {
    const res = await api.post<SessionStartResponse>('/sessions/start', payload);
    return res.data;
  },

  /**
   * Fetches interview session history for the current candidate.
   */
  async getSessions(): Promise<{ sessions: InterviewSession[] }> {
    const res = await api.get<{ sessions: InterviewSession[] }>('/sessions');
    return res.data;
  },

  /**
   * Fetches a specific interview session by its ID.
   */
  async getSessionById(sessionId: string): Promise<{ session: InterviewSession }> {
    const res = await api.get<{ session: InterviewSession }>(`/sessions/${sessionId}`);
    return res.data;
  },

  /**
   * Executes code against question sample test cases or custom input in sandbox.
   */
  async runCode(
    sessionId: string,
    code: string,
    language: string,
    customInput?: string
  ): Promise<import('../types').RunCodeResponse> {
    const res = await api.post<import('../types').RunCodeResponse>(`/sessions/${sessionId}/run-code`, {
      code,
      language,
      customInput
    });
    return res.data;
  },

  /**
   * Evaluates code against hidden test cases. Never exposes secret inputs.
   */
  async submitCode(
    sessionId: string,
    code: string,
    language: string
  ): Promise<import('../types').SubmitCodeResponse> {
    const res = await api.post<import('../types').SubmitCodeResponse>(`/sessions/${sessionId}/submit-code`, {
      code,
      language
    });
    return res.data;
  },

  /**
   * Silently persists candidate draft code so reload does not lose state.
   */
  async saveDraftCode(sessionId: string, code: string, language: string): Promise<void> {
    await api.put(`/sessions/${sessionId}/code`, { code, language });
  },

  /**
   * Transitions interview session to the target stage on backend.
   */
  async transitionStage(
    sessionId: string,
    stage: 'introduction' | 'live_coding' | 'feedback' | 'completed'
  ): Promise<{ currentStage: string; message: string }> {
    const res = await api.post(`/sessions/${sessionId}/stage`, { stage });
    return res.data;
  },

  /**
   * Requests backend Question Engine to advance to the next assigned question.
   */
  async advanceQuestion(sessionId: string): Promise<any> {
    const res = await api.post(`/sessions/${sessionId}/next-question`);
    return res.data;
  },

  /**
   * Concludes the interview session and generates final scorecard.
   */
  async completeSession(
    sessionId: string,
    reason?: string
  ): Promise<{ status: string; feedback: import('../types').IInterviewFeedback }> {
    const res = await api.post(`/sessions/${sessionId}/complete`, { reason });
    return res.data;
  },

  /**
   * Retrieves the structured interview feedback report.
   */
  async getFeedback(
    sessionId: string
  ): Promise<{ sessionId: string; feedback: import('../types').IInterviewFeedback }> {
    const res = await api.get(`/sessions/${sessionId}/feedback`);
    return res.data;
  }
};

