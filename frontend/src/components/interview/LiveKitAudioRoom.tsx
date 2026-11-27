import React, { useState, useEffect } from 'react';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  StartAudio,
  useLocalParticipant,
  useParticipants,
  useRoomContext
} from '@livekit/components-react';
import { RoomEvent } from 'livekit-client';
import { CurrentQuestion, QuestionProgress, RunCodeResponse, SubmitCodeResponse, IInterviewFeedback, InterviewStage } from '../../types';
import { ProblemStatementPanel } from './ProblemStatementPanel';
import { MonacoCodingWorkspace } from './MonacoCodingWorkspace';
import { InterviewFeedbackReport } from './InterviewFeedbackReport';
import { sessionService } from '../../services/session.service';
import {
  Mic,
  MicOff,
  PhoneOff,
  Check,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  Code2,
  FileText,
  UserCheck
} from 'lucide-react';

interface LiveKitAudioRoomProps {
  sessionId: string;
  serverUrl: string;
  token: string;
  roomName: string;
  interviewer: {
    name: string;
    role?: string;
    avatarUrl?: string;
    description?: string;
  };
  capSeconds: number;
  roundType: string;
  companyId: string;
  candidateName: string;
  currentQuestion?: CurrentQuestion | null;
  questionProgress?: QuestionProgress;
  initialStage?: InterviewStage;
  initialFeedback?: IInterviewFeedback | null;
  onLeaveRoom: () => void;
}

export const LiveKitAudioRoom: React.FC<LiveKitAudioRoomProps> = ({
  sessionId,
  serverUrl,
  token,
  roomName,
  interviewer,
  capSeconds,
  roundType,
  companyId,
  candidateName,
  currentQuestion,
  questionProgress,
  initialStage,
  initialFeedback,
  onLeaveRoom
}) => {
  return (
    <LiveKitRoom
      serverUrl={serverUrl}
      token={token}
      connect={true}
      video={false}
      audio={true}
      className="flex-1 flex flex-col h-screen w-screen bg-[#0D0805] text-[#FAF3EF] overflow-hidden select-none"
    >
      <RoomAudioRenderer />
      <StartAudio
        label="Click to unmute interviewer audio"
        className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-gradient-to-r from-[#F5D88E] via-[#ECC972] to-[#DEB855] text-[#1A1008] rounded-full shadow-[0_4px_20px_rgba(236,201,114,0.35)] font-bold text-xs flex items-center space-x-2 cursor-pointer animate-bounce"
      />
      <InterviewStageContent
        sessionId={sessionId}
        roomName={roomName}
        interviewer={interviewer}
        capSeconds={capSeconds}
        roundType={roundType}
        companyId={companyId}
        candidateName={candidateName}
        currentQuestion={currentQuestion}
        questionProgress={questionProgress}
        initialStage={initialStage}
        initialFeedback={initialFeedback}
        onLeaveRoom={onLeaveRoom}
      />
    </LiveKitRoom>
  );
};

interface InterviewStageContentProps {
  sessionId: string;
  roomName: string;
  interviewer: {
    name: string;
    role?: string;
    avatarUrl?: string;
    description?: string;
  };
  capSeconds: number;
  roundType: string;
  companyId: string;
  candidateName: string;
  currentQuestion?: CurrentQuestion | null;
  questionProgress?: QuestionProgress;
  initialStage?: InterviewStage;
  initialFeedback?: IInterviewFeedback | null;
  onLeaveRoom: () => void;
}

const InterviewStageContent: React.FC<InterviewStageContentProps> = ({
  sessionId,
  interviewer,
  capSeconds,
  roundType,
  companyId,
  candidateName,
  currentQuestion,
  questionProgress,
  initialStage,
  initialFeedback,
  onLeaveRoom
}) => {
  const room = useRoomContext();
  const { localParticipant, isMicrophoneEnabled } = useLocalParticipant();
  const participants = useParticipants();

  // Find remote interviewer participant
  const remoteInterviewer = participants.find((p) => !p.isLocal);
  const isInterviewerSpeaking = remoteInterviewer?.isSpeaking || false;
  const isCandidateSpeaking = localParticipant?.isSpeaking || false;

  // Active Stage State Machine: 'introduction' | 'live_coding' | 'feedback'
  const [activePhase, setActivePhase] = useState<'introduction' | 'live_coding' | 'feedback'>(() => {
    if (initialStage === 'live_coding') return 'live_coding';
    if (initialStage === 'feedback' || initialStage === 'completed') return 'feedback';
    return 'introduction';
  });

  // Mobile active tab: 'problem' | 'code' | 'call'
  const [mobileTab, setMobileTab] = useState<'problem' | 'code' | 'call'>('code');

  const [feedback, setFeedback] = useState<IInterviewFeedback | null>(initialFeedback || null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [isConfirmingExit, setIsConfirmingExit] = useState<boolean>(false);
  const [isBeginningCoding, setIsBeginningCoding] = useState<boolean>(false);
  const [isConcludeModalOpen, setIsConcludeModalOpen] = useState<boolean>(false);

  // Live Timer
  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Listen for Stage Progression events via LiveKit DataChannel
  useEffect(() => {
    if (!room) return;

    const handleDataReceived = (payload: Uint8Array, _participant: any, _kind: any, topic?: string) => {
      try {
        const text = new TextDecoder().decode(payload);
        const data = JSON.parse(text);

        if (data.type === 'STAGE_TRANSITION' || topic === 'stage-transition') {
          const nextStage: InterviewStage = data.stage;
          if (nextStage === 'live_coding') {
            setActivePhase('live_coding');
          } else if (nextStage === 'feedback' || nextStage === 'completed') {
            setActivePhase('feedback');
            if (data.feedback) {
              setFeedback(data.feedback);
            }
          }
        }

        if (data.type === 'INTERVIEW_FEEDBACK' && data.feedback) {
          setFeedback(data.feedback);
          setActivePhase('feedback');
        }
      } catch (err) {
        console.warn('LiveKit data packet parse warning:', err);
      }
    };

    room.on(RoomEvent.DataReceived, handleDataReceived);
    return () => {
      room.off(RoomEvent.DataReceived, handleDataReceived);
    };
  }, [room]);

  const toggleMic = async () => {
    if (localParticipant) {
      await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
    }
  };

  const handleBeginCoding = async () => {
    if (isBeginningCoding) return;
    try {
      setIsBeginningCoding(true);
      await sessionService.transitionStage(sessionId, 'live_coding');
      setActivePhase('live_coding');
    } catch (err) {
      console.error('Failed to transition to live coding stage:', err);
      setActivePhase('live_coding');
    } finally {
      setIsBeginningCoding(false);
    }
  };

  const handleConcludeInterview = async () => {
    try {
      setIsConcludeModalOpen(false);
      setActivePhase('feedback');
      const res = await sessionService.completeSession(sessionId);
      if (res?.feedback) {
        setFeedback(res.feedback);
      }
    } catch (err) {
      console.error('Failed to conclude interview:', err);
      try {
        const fbRes = await sessionService.getFeedback(sessionId);
        if (fbRes?.feedback) setFeedback(fbRes.feedback);
      } catch (e) {
        console.warn('Feedback fallback warning:', e);
      }
    }
  };

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleCodeChange = (codeVal: string, langVal: string) => {
    if (!room || !localParticipant) return;
    try {
      const payload = JSON.stringify({
        type: 'CODE_DELTA',
        sessionId,
        code: codeVal,
        language: langVal,
        timestamp: Date.now()
      });
      room.localParticipant.publishData(new TextEncoder().encode(payload), {
        reliable: true,
        topic: 'code-sync'
      });
    } catch (err) {
      console.warn('LiveKit code sync warning:', err);
    }
  };

  const handleCodeRun = (runResult: RunCodeResponse) => {
    if (!room || !localParticipant) return;
    try {
      const payload = JSON.stringify({
        type: 'CODE_RUN_RESULT',
        sessionId,
        runResult,
        timestamp: Date.now()
      });
      room.localParticipant.publishData(new TextEncoder().encode(payload), {
        reliable: true,
        topic: 'code-execution'
      });
    } catch (err) {
      console.warn('LiveKit code run sync warning:', err);
    }
  };

  const handleSubmitSuccess = (submitResult: SubmitCodeResponse) => {
    if (!room || !localParticipant) return;
    try {
      const payload = JSON.stringify({
        type: 'SOLUTION_SUBMITTED',
        sessionId,
        submitResult,
        timestamp: Date.now()
      });
      room.localParticipant.publishData(new TextEncoder().encode(payload), {
        reliable: true,
        topic: 'solution-submission'
      });
    } catch (err) {
      console.warn('LiveKit submission sync warning:', err);
    }
  };

  const interviewerPhoto =
    interviewer.avatarUrl && !interviewer.avatarUrl.includes('dicebear') && !interviewer.avatarUrl.includes('bottts')
      ? interviewer.avatarUrl
      : '/assets/samarth.jpg';

  return (
    <div className="flex-1 flex flex-col h-full bg-[#0D0805] text-[#FAF3EF] overflow-hidden relative">
      {/* Top Ambient Glow */}
      <div className="absolute top-0 inset-x-0 h-28 bg-gradient-to-b from-[#8B4513]/10 to-transparent pointer-events-none" />

      {/* Top Header Bar Matching Reference */}
      <header className="h-16 flex-shrink-0 px-4 sm:px-6 flex items-center justify-between border-b border-[#2E1E14] bg-[#140C08]/90 backdrop-blur-md relative z-20">
        {/* Left: InterviewX Brand Logo */}
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#F5D88E] via-[#ECC972] to-[#DEB855] text-[#1A1008] font-bold text-base flex items-center justify-center shadow-[0_2px_10px_rgba(236,201,114,0.3)]">
            <span>X</span>
          </div>
          <span className="font-serif text-lg font-bold tracking-tight text-[#FAF3EF]">
            Interview<span className="text-[#ECC972]">X</span>
          </span>
        </div>

        {/* Center: Stage Navigation Breadcrumbs */}
        <nav aria-label="Interview progress" className="hidden md:flex items-center space-x-3">
          {/* Step 1: Introduction */}
          <div className="flex items-center space-x-2">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                activePhase !== 'introduction'
                  ? 'bg-[#241710] text-[#ECC972] border border-[#3E281C]'
                  : 'bg-gradient-to-r from-[#F5D88E] to-[#ECC972] text-[#1A1008] shadow-[0_0_12px_rgba(236,201,114,0.4)]'
              }`}
            >
              {activePhase !== 'introduction' ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : '1'}
            </span>
            <span
              className={`text-xs font-medium ${
                activePhase === 'introduction' ? 'text-[#FAF3EF] font-bold' : 'text-[#BDAFA7]'
              }`}
            >
              Introduction
            </span>
          </div>

          <span className="w-8 h-[1.5px] bg-[#2E1E14] rounded-full" />

          {/* Step 2: Coding */}
          <div className="flex items-center space-x-2">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                activePhase === 'live_coding'
                  ? 'bg-gradient-to-r from-[#F5D88E] to-[#ECC972] text-[#1A1008] shadow-[0_0_15px_rgba(236,201,114,0.5)]'
                  : activePhase === 'feedback'
                  ? 'bg-[#241710] text-[#ECC972] border border-[#3E281C]'
                  : 'bg-[#1C120C] text-[#8F827B] border border-[#2E1E14]'
              }`}
            >
              {activePhase === 'feedback' ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : '2'}
            </span>
            <span
              className={`text-xs font-medium ${
                activePhase === 'live_coding' ? 'text-[#FAF3EF] font-bold' : 'text-[#BDAFA7]'
              }`}
            >
              Coding
            </span>
          </div>

          <span className="w-8 h-[1.5px] bg-[#2E1E14] rounded-full" />

          {/* Step 3: Wrap-up / Feedback */}
          <div className="flex items-center space-x-2">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                activePhase === 'feedback'
                  ? 'bg-gradient-to-r from-[#F5D88E] to-[#ECC972] text-[#1A1008] shadow-[0_0_15px_rgba(236,201,114,0.5)]'
                  : 'bg-[#1C120C] text-[#8F827B] border border-[#2E1E14]'
              }`}
            >
              3
            </span>
            <span
              className={`text-xs font-medium ${
                activePhase === 'feedback' ? 'text-[#FAF3EF] font-bold' : 'text-[#BDAFA7]'
              }`}
            >
              Wrap-up
            </span>
          </div>
        </nav>

        {/* Right: Live Clock Timer Pill */}
        <div className="flex items-center space-x-3">
          {activePhase === 'live_coding' && (
            <button
              onClick={() => setIsConcludeModalOpen(true)}
              className="hidden lg:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#241710] hover:bg-[#301E15] border border-[#3E281C] text-xs font-medium text-[#FAF3EF] transition"
            >
              <span>Conclude Interview</span>
            </button>
          )}

          <div className="flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-[#1A110D] border border-[#2E1E14] text-xs font-mono">
            <div className={`w-2 h-2 rounded-full ${activePhase === 'feedback' ? 'bg-emerald-400' : 'bg-[#FF5A4E] animate-pulse'}`} />
            <span className="text-[#FAF3EF] font-medium">
              {activePhase === 'feedback'
                ? `Done ${formatTimer(elapsedSeconds)}`
                : `Live ${formatTimer(elapsedSeconds)} / ${formatTimer(capSeconds)}`}
            </span>
          </div>
        </div>
      </header>

      {/* Mobile Tab Switcher (Visible only below lg breakpoint) */}
      {activePhase === 'live_coding' && (
        <div className="lg:hidden flex items-center justify-center gap-2 px-4 py-2 bg-[#140C08] border-b border-[#2E1E14] z-20">
          <button
            onClick={() => setMobileTab('problem')}
            className={`flex-1 py-1.5 rounded-full text-xs font-medium transition flex items-center justify-center gap-1.5 ${
              mobileTab === 'problem'
                ? 'bg-[#241710] text-[#FAF3EF] border border-[#3E281C]'
                : 'text-[#BDAFA7]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Problem</span>
          </button>
          <button
            onClick={() => setMobileTab('code')}
            className={`flex-1 py-1.5 rounded-full text-xs font-medium transition flex items-center justify-center gap-1.5 ${
              mobileTab === 'code'
                ? 'bg-[#241710] text-[#FAF3EF] border border-[#3E281C]'
                : 'text-[#BDAFA7]'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Code & Tests</span>
          </button>
          <button
            onClick={() => setMobileTab('call')}
            className={`flex-1 py-1.5 rounded-full text-xs font-medium transition flex items-center justify-center gap-1.5 ${
              mobileTab === 'call'
                ? 'bg-[#241710] text-[#FAF3EF] border border-[#3E281C]'
                : 'text-[#BDAFA7]'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Interview Call</span>
          </button>
        </div>
      )}

      {/* Main Work Area: Driven by Active Phase */}
      {activePhase === 'feedback' ? (
        feedback ? (
          <main className="flex-1 overflow-hidden relative z-10 p-3 sm:p-5">
            <InterviewFeedbackReport
              feedback={feedback}
              problemTitle={currentQuestion?.title}
              companyId={companyId}
              roundType={roundType}
              onReturnToDashboard={onLeaveRoom}
            />
          </main>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#241710] border border-[#3E281C] flex items-center justify-center text-[#ECC972] animate-pulse">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-serif font-bold text-ivory">Compiling Evaluation Scorecard</h3>
            <p className="text-xs text-muted max-w-md leading-relaxed">
              Synthesizing code correctness, algorithmic strategy, execution runtime, and spoken dialogue turns with {interviewer.name}...
            </p>
          </div>
        )
      ) : activePhase === 'introduction' ? (
        /* INTRODUCTION STAGE: Problem Sheet on Left & Introduction Briefing on Right */
        <main className="flex-1 flex flex-col lg:flex-row overflow-hidden p-3 sm:p-4 gap-3 sm:gap-4 relative z-10">
          {/* Left Problem Statement Panel */}
          <section className="w-full lg:w-[40%] h-full flex flex-col flex-shrink-0 overflow-hidden">
            <ProblemStatementPanel
              question={currentQuestion || null}
              progress={questionProgress}
              companyId={companyId}
              roundType={roundType}
            />
          </section>

          {/* Right Stage 1 Briefing Panel */}
          <section className="w-full lg:w-[60%] h-full flex flex-col flex-1 overflow-y-auto bg-[#170F0B] rounded-2xl border border-[#2E1E14] p-6 sm:p-8 justify-between shadow-card-dark select-none">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-[#2E1E14]">
                <div className="flex items-center space-x-4">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden border border-[#3E281C] shadow-md">
                    <img
                      src={interviewerPhoto}
                      alt={interviewer.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <h3 className="text-base font-serif font-bold text-ivory flex items-center gap-2">
                      <span>{interviewer.name}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#241710] text-gold-champagne border border-[#3E281C]">
                        AI Evaluator
                      </span>
                    </h3>
                    <p className="text-xs text-[#BDAFA7]">
                      {isInterviewerSpeaking ? 'Speaking with you...' : 'Listening to candidate...'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-xs font-mono text-emerald-400">Audio Connected</span>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-mono uppercase tracking-wider text-[#BDAFA7]">
                  Assessment Protocol
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-4 rounded-xl bg-[#110B08] border border-[#261810] space-y-1.5">
                    <div className="flex items-center space-x-2 text-xs font-semibold text-ivory">
                      <span className="w-5 h-5 rounded-full bg-[#241710] border border-[#3E281C] text-gold-champagne text-[10px] flex items-center justify-center font-mono">1</span>
                      <span>Discuss Your Approach</span>
                    </div>
                    <p className="text-[11px] text-[#BDAFA7] leading-relaxed">
                      Vocalize time and space complexity lower bounds, data structure choices, and edge cases.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#110B08] border border-[#261810] space-y-1.5">
                    <div className="flex items-center space-x-2 text-xs font-semibold text-ivory">
                      <span className="w-5 h-5 rounded-full bg-[#241710] border border-[#3E281C] text-gold-champagne text-[10px] flex items-center justify-center font-mono">2</span>
                      <span>Implement Clean Code</span>
                    </div>
                    <p className="text-[11px] text-[#BDAFA7] leading-relaxed">
                      Write modular, idiomatic code inside the Monaco editor with preloaded starter templates.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#110B08] border border-[#261810] space-y-1.5">
                    <div className="flex items-center space-x-2 text-xs font-semibold text-ivory">
                      <span className="w-5 h-5 rounded-full bg-[#241710] border border-[#3E281C] text-gold-champagne text-[10px] flex items-center justify-center font-mono">3</span>
                      <span>Run Sample Tests</span>
                    </div>
                    <p className="text-[11px] text-[#BDAFA7] leading-relaxed">
                      Execute public examples and custom inputs in the isolated runner before final submission.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#110B08] border border-[#261810] space-y-1.5">
                    <div className="flex items-center space-x-2 text-xs font-semibold text-ivory">
                      <span className="w-5 h-5 rounded-full bg-[#241710] border border-[#3E281C] text-gold-champagne text-[10px] flex items-center justify-center font-mono">4</span>
                      <span>Lock & Submit</span>
                    </div>
                    <p className="text-[11px] text-[#BDAFA7] leading-relaxed">
                      Submit for evaluation across hidden adversarial test cases to compile your final scorecard.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-[#2E1E14] flex items-center justify-between">
              <div className="text-xs text-[#BDAFA7] font-mono">
                Assigned Problem: <span className="text-ivory font-semibold">{currentQuestion?.title || 'Current Question'}</span>
              </div>

              <button
                onClick={handleBeginCoding}
                disabled={isBeginningCoding}
                className="flex items-center space-x-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#F5D88E] via-[#ECC972] to-[#DEB855] text-[#1A1008] text-xs font-bold shadow-[0_4px_20px_rgba(236,201,114,0.35)] hover:brightness-105 active:scale-95 transition disabled:opacity-60"
              >
                <span>{isBeginningCoding ? 'Preparing Workspace...' : 'Begin Live Coding'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        </main>
      ) : (
        /* LIVE CODING STAGE: Reference-Matching 3-Column Layout */
        <main className="flex-1 flex overflow-hidden p-3 sm:p-4 gap-3 sm:gap-3.5 relative z-10">
          {/* Column 1: Left Problem Statement Panel (28-30% on desktop) */}
          <section
            className={`w-full lg:w-[360px] xl:w-[390px] h-full flex flex-col flex-shrink-0 overflow-hidden ${
              mobileTab !== 'problem' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <ProblemStatementPanel
              question={currentQuestion || null}
              progress={questionProgress}
              companyId={companyId}
              roundType={roundType}
            />
          </section>

          {/* Column 2: Center Monaco Coding Workspace & Tests (flex-1 on desktop) */}
          <section
            className={`w-full flex-1 h-full flex flex-col overflow-hidden min-w-0 ${
              mobileTab !== 'code' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <MonacoCodingWorkspace
              sessionId={sessionId}
              question={currentQuestion || null}
              initialLanguage="python"
              interviewerName={interviewer.name}
              onCodeChange={handleCodeChange}
              onCodeRun={handleCodeRun}
              onSubmitSuccess={handleSubmitSuccess}
            />
          </section>

          {/* Column 3: Right Interviewer Video & Candidate Call Column (250-270px on desktop) */}
          <section
            className={`w-full lg:w-[250px] xl:w-[270px] h-full flex flex-col flex-shrink-0 gap-3 justify-between ${
              mobileTab !== 'call' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            {/* Top Card: Interviewer Video Card */}
            <div className="flex-1 min-h-[220px] max-h-[320px] bg-[#170F0B] rounded-2xl border border-[#2E1E14] overflow-hidden relative flex flex-col shadow-card-dark">
              {/* Interviewer Photo */}
              <div className="w-full h-full relative">
                <img
                  src={interviewerPhoto}
                  alt={`${interviewer.name}, AI Interviewer`}
                  className="w-full h-full object-cover"
                />
                {/* Bottom Overlay Gradient */}
                <div className="absolute inset-x-0 bottom-0 pt-16 pb-3 px-3.5 bg-gradient-to-t from-[#140C08] via-[#140C08]/85 to-transparent flex flex-col justify-end">
                  <div className="text-sm sm:text-base font-serif font-bold text-white tracking-wide">
                    {interviewer.name}
                  </div>
                  <div className="text-[11px] text-[#BDAFA7] flex items-center justify-between">
                    <span>AI interviewer · {isInterviewerSpeaking ? 'Speaking' : 'Listening'}</span>
                  </div>

                  {/* Audio Waveform Bars underneath Samarth */}
                  <div className="flex items-center gap-1 mt-2.5 h-3">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((barIdx) => (
                      <span
                        key={barIdx}
                        className={`w-1 rounded-full transition-all duration-150 ${
                          isInterviewerSpeaking
                            ? 'bg-[#ECC972] animate-soundwave-' + ((barIdx % 5) + 1)
                            : 'bg-[#5A3E2A] h-1 opacity-60'
                        }`}
                        style={{ height: isInterviewerSpeaking ? undefined : '3px' }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Card: Candidate Call Card */}
            <div className="flex-1 min-h-[190px] max-h-[260px] bg-[#170F0B] rounded-2xl border border-[#2E1E14] p-4 flex flex-col items-center justify-center relative shadow-card-dark">
              {/* Candidate Avatar Shield / Knight Badge */}
              <div className="w-20 h-20 sm:w-24 sm:h-24 relative flex items-center justify-center">
                <img
                  src="/assets/knight-coin.webp"
                  alt="Candidate Avatar"
                  className="w-full h-full object-contain filter drop-shadow-[0_8px_18px_rgba(52,98,235,0.4)]"
                />
              </div>

              {/* Candidate Info */}
              <div className="mt-2 text-center">
                <div className="text-xs sm:text-sm font-semibold text-[#FAF3EF] flex items-center justify-center gap-1.5">
                  <Mic className={`w-3.5 h-3.5 ${isMicrophoneEnabled ? 'text-[#86A6FF]' : 'text-[#FF8A80]'}`} />
                  <span>{candidateName || 'Candidate'} (you)</span>
                </div>
                <div className="text-[11px] text-[#BDAFA7]">
                  {!isMicrophoneEnabled
                    ? 'Muted'
                    : isCandidateSpeaking
                    ? 'Speaking'
                    : 'Listening'}
                </div>

                {/* Candidate Waveform Bars */}
                <div className="flex items-center justify-center gap-1 mt-2.5 h-3">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((barIdx) => (
                    <span
                      key={barIdx}
                      className={`w-1 rounded-full transition-all duration-150 ${
                        isCandidateSpeaking && isMicrophoneEnabled
                          ? 'bg-[#86A6FF] animate-soundwave-' + ((barIdx % 5) + 1)
                          : 'bg-[#2E1E14] h-1 opacity-60'
                      }`}
                      style={{ height: isCandidateSpeaking && isMicrophoneEnabled ? undefined : '3px' }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Call Controls Row */}
            <div className="flex items-center gap-2.5 pt-1 flex-shrink-0">
              {/* Mic Toggle Button */}
              <button
                onClick={toggleMic}
                className={`w-12 h-12 rounded-full flex items-center justify-center transition border ${
                  isMicrophoneEnabled
                    ? 'bg-[#241710] hover:bg-[#301E15] text-[#FAF3EF] border-[#3E281C]'
                    : 'bg-terracotta text-white border-transparent'
                }`}
                title={isMicrophoneEnabled ? 'Mute Microphone' : 'Unmute Microphone'}
              >
                {isMicrophoneEnabled ? (
                  <Mic className="w-5 h-5 text-[#FAF3EF]" />
                ) : (
                  <MicOff className="w-5 h-5 text-white" />
                )}
              </button>

              {/* End Call Button */}
              <button
                onClick={() => setIsConfirmingExit(true)}
                className="flex-1 h-12 rounded-full bg-terracotta hover:bg-terracotta-hover text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg transition"
                title="End interview call"
              >
                <PhoneOff className="w-4 h-4" />
                <span>End call</span>
              </button>
            </div>
          </section>
        </main>
      )}

      {/* Confirmation Exit Modal */}
      {isConfirmingExit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in select-none">
          <div className="w-full max-w-sm p-6 rounded-3xl bg-[#170F0B] border border-[#2E1E14] space-y-4 text-ivory text-center relative overflow-hidden shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-terracotta/15 border border-terracotta/30 flex items-center justify-center text-terracotta mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <h3 className="text-base font-serif font-bold text-ivory">Leave Interview Call?</h3>
            <p className="text-xs text-[#BDAFA7] leading-relaxed">
              Leaving the active call will disconnect audio and stop the live session. Your code drafts and submitted solutions have been preserved.
            </p>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setIsConfirmingExit(false)}
                className="px-4 py-2 text-xs font-semibold text-[#BDAFA7] hover:text-ivory rounded-full bg-[#241710] border border-[#3E281C] transition"
              >
                Continue Interview
              </button>
              <button
                onClick={() => {
                  setIsConfirmingExit(false);
                  onLeaveRoom();
                }}
                className="px-5 py-2 text-xs font-semibold text-white rounded-full bg-terracotta hover:bg-terracotta-hover transition shadow-sm"
              >
                End Call
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Conclude Modal */}
      {isConcludeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in select-none">
          <div className="w-full max-w-sm p-6 rounded-3xl bg-[#170F0B] border border-[#2E1E14] space-y-4 text-ivory text-center relative overflow-hidden shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-gold/15 border border-gold/30 flex items-center justify-center text-[#ECC972] mx-auto">
              <Sparkles className="w-6 h-6" />
            </div>

            <h3 className="text-base font-serif font-bold text-ivory">Conclude Interview Round?</h3>
            <p className="text-xs text-[#BDAFA7] leading-relaxed">
              This will lock the coding session and compile your final evaluation report with Samarth Rao.
            </p>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setIsConcludeModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-[#BDAFA7] hover:text-ivory rounded-full bg-[#241710] border border-[#3E281C] transition"
              >
                Back to Coding
              </button>
              <button
                onClick={handleConcludeInterview}
                className="px-5 py-2 text-xs font-bold text-[#1A1008] rounded-full bg-gradient-to-r from-[#F5D88E] via-[#ECC972] to-[#DEB855] hover:brightness-105 transition shadow-[0_4px_20px_rgba(236,201,114,0.35)]"
              >
                Conclude & Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
