import React, { useEffect, useState } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { PATHS } from '../routes/paths';
import { sessionService } from '../services/session.service';
import { SessionStartResponse, InterviewSession } from '../types';
import { LiveKitAudioRoom } from '../components/interview/LiveKitAudioRoom';
import { AlertCircle, RefreshCw, ArrowLeft, Sparkles } from 'lucide-react';

export const InterviewRoom: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [sessionData, setSessionData] = useState<SessionStartResponse | null>(
    (location.state as any)?.sessionData || null
  );
  const [sessionDoc, setSessionDoc] = useState<InterviewSession | null>(null);
  const [loading, setLoading] = useState<boolean>(!sessionData);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadSession() {
      if (sessionData || !id) return;

      try {
        setLoading(true);
        setError(null);
        const res = (await sessionService.getSessionById(id)) as any;
        const session = res.session;

        if (!isMounted) return;
        setSessionDoc(session);

        // Handle completed sessions cleanly by loading feedback report
        if (session.status === 'completed' || res.currentStage === 'feedback') {
          let feedback = res.feedback;
          if (!feedback) {
            try {
              const fbRes = await sessionService.getFeedback(id);
              feedback = fbRes.feedback;
            } catch (fbErr) {
              console.warn('Feedback fetch warning:', fbErr);
            }
          }

          setSessionData({
            sessionId: id,
            webrtc: res.webrtc || { url: '', token: '', roomName: session.roomName },
            companyId: session.companyId,
            interviewMode: session.interviewMode || 'company',
            targetRole: session.targetRole || 'backend',
            experienceLevel: session.experienceLevel || 'mid',
            roundType: session.roundType || 'dsa',
            difficulty: session.difficulty || 'medium',
            language: session.language || 'python',
            interviewer: {
              name: session.interviewerPersona || 'Samarth Rao',
              role: 'Staff Engineer & Interviewer',
              avatarUrl: '/assets/samarth.jpg',
              description: 'Conducting live technical assessment'
            },
            capSeconds: session.capSeconds || 1500,
            currentQuestion: res.currentQuestion,
            questionProgress: res.questionProgress || { current: 1, total: 1 },
            currentStage: 'feedback',
            feedback,
            isReentry: true
          });
          return;
        }

        if (session.status === 'abandoned' || session.status === 'failed') {
          setError(`This interview session has already ended (${session.status}).`);
          return;
        }

        if (res.webrtc && res.currentQuestion) {
          setSessionData({
            sessionId: id,
            webrtc: res.webrtc,
            companyId: session.companyId,
            interviewMode: session.interviewMode || 'company',
            targetRole: session.targetRole || 'backend',
            experienceLevel: session.experienceLevel || 'mid',
            roundType: session.roundType || 'dsa',
            difficulty: session.difficulty || 'medium',
            language: session.language || 'python',
            interviewer: {
              name: session.interviewerPersona || 'Samarth Rao',
              role: 'Staff Engineer & Interviewer',
              avatarUrl: '/assets/samarth.jpg',
              description: 'Conducting live technical assessment'
            },
            capSeconds: session.capSeconds || 1500,
            currentQuestion: res.currentQuestion,
            questionProgress: res.questionProgress || { current: 1, total: 1 },
            currentStage: res.currentStage || session.currentStage || 'introduction',
            feedback: res.feedback || null,
            isReentry: true
          });
          return;
        }

        const startRes = await sessionService.startSession({
          companyId: session.companyId,
          roundType: session.roundType,
          difficulty: session.difficulty,
          language: session.language
        });

        if (isMounted) {
          setSessionData(startRes);
        }
      } catch (err: any) {
        if (!isMounted) return;
        console.error('Failed to reload session for interview room:', err);
        setError(
          err.response?.data?.message ||
            err.message ||
            'Failed to establish interview session. Please return to dashboard and try again.'
        );
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadSession();

    return () => {
      isMounted = false;
    };
  }, [id, sessionData]);

  const handleLeaveRoom = () => {
    navigate(PATHS.DASHBOARD);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-ivory select-none">
        <div className="flex flex-col items-center space-y-4 max-w-sm text-center">
          <div className="w-12 h-12 rounded-2xl bg-crimson/15 border border-crimson/30 flex items-center justify-center text-crimson-light animate-pulse">
            <Sparkles className="w-6 h-6 text-crimson" />
          </div>
          <h2 className="text-2xl font-serif font-bold text-ivory">Entering Virtual Studio</h2>
          <p className="text-xs text-muted-light leading-relaxed">
            Provisioning isolated media tracks and synchronizing audio channels with Samarth Rao...
          </p>
        </div>
      </div>
    );
  }

  if (error || !sessionData) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-ivory select-none">
        <div className="w-full max-w-md p-8 sm:p-10 rounded-3xl bg-surface-card border border-surface-borderLight shadow-card-dark text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-crimson/15 text-crimson-light border border-crimson/30 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-serif font-bold text-ivory">Unable to Enter Studio</h2>
          <p className="text-xs text-muted-light leading-relaxed">{error || 'Session could not be located.'}</p>
          <div className="flex items-center justify-center gap-3 pt-3">
            <button
              onClick={() => navigate(PATHS.DASHBOARD)}
              className="flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-muted-light hover:text-ivory bg-surface-elevated hover:bg-surface-highlight border border-surface-border transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Dashboard</span>
            </button>
            <button
              onClick={() => window.location.reload()}
              className="flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-crimson hover:bg-crimson-glow transition shadow-glow-crimson"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-background overflow-hidden flex flex-col">
      <LiveKitAudioRoom
        sessionId={sessionData.sessionId}
        serverUrl={sessionData.webrtc.livekitUrl || sessionData.webrtc.url || 'http://localhost:7880'}
        token={sessionData.webrtc.token}
        roomName={sessionData.webrtc.roomName}
        interviewer={sessionData.interviewer}
        capSeconds={sessionData.capSeconds}
        roundType={sessionData.roundType || sessionDoc?.roundType || 'dsa'}
        companyId={sessionData.companyId || sessionDoc?.companyId || 'tech'}
        candidateName={user?.fullName || user?.givenName || 'Candidate'}
        currentQuestion={sessionData.currentQuestion}
        questionProgress={sessionData.questionProgress}
        initialStage={sessionData.currentStage || (sessionDoc?.status === 'completed' ? 'feedback' : 'introduction')}
        initialFeedback={sessionData.feedback || (sessionDoc as any)?.feedback || null}
        onLeaveRoom={handleLeaveRoom}
      />
    </div>
  );
};
