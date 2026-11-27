import React, { useEffect, useState } from 'react';
import { Mic, Volume2, CheckCircle2, AlertCircle, RefreshCw, X } from 'lucide-react';
import { useCalibratedMic } from '../../hooks/useCalibratedMic';

interface MicCheckModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProceed: () => void;
  isStartingSession?: boolean;
  error?: string | null;
}

export const MicCheckModal: React.FC<MicCheckModalProps> = ({
  isOpen,
  onClose,
  onProceed,
  isStartingSession = false,
  error = null
}) => {
  const [hasSpoken, setHasSpoken] = useState(false);
  const {
    status,
    errorMessage,
    audioLevel,
    noiseFloor,
    snr,
    isSpeaking,
    devices,
    selectedDeviceId,
    selectDevice,
    startCalibration,
    stop
  } = useCalibratedMic();

  useEffect(() => {
    if (isSpeaking) {
      setHasSpoken(true);
    }
  }, [isSpeaking]);

  useEffect(() => {
    if (isOpen) {
      setHasSpoken(false);
      startCalibration();
    } else {
      stop();
    }
  }, [isOpen, startCalibration, stop]);

  if (!isOpen) return null;

  const handleProceed = () => {
    if (isStartingSession) return;
    stop();
    onProceed();
  };

  const handleClose = () => {
    stop();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in select-none">
      <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-surface-card border border-surface-borderLight shadow-2xl text-ivory">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-surface-border bg-surface-card/90">
          <div className="flex items-center space-x-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-2xl bg-crimson/15 text-crimson-light border border-crimson/30 shadow-md">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-serif font-bold text-ivory">Acoustic Calibration</h3>
              <p className="text-xs text-muted-light">Calibrating your microphone for real-time AI speech</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={isStartingSession}
            className="text-muted hover:text-ivory transition-colors p-1.5 rounded-xl hover:bg-surface-elevated"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {/* Device Selection */}
          <div>
            <label className="block text-xs font-semibold text-muted-light uppercase tracking-wider mb-2">
              Audio Input Device
            </label>
            <select
              value={selectedDeviceId}
              onChange={(e) => {
                selectDevice(e.target.value);
                setTimeout(() => startCalibration(), 50);
              }}
              disabled={status === 'calibrating' || isStartingSession}
              className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-surface-elevated border border-surface-border text-ivory focus:outline-none focus:border-crimson transition shadow-inner"
            >
              {devices.length === 0 ? (
                <option value="">Default Microphone</option>
              ) : (
                devices.map((device) => (
                  <option key={device.deviceId} value={device.deviceId} className="bg-surface-card text-ivory">
                    {device.label}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Meter Card */}
          <div className="p-5 rounded-2xl bg-surface-elevated/70 border border-surface-border space-y-4">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-muted">Acoustic Meter</span>
              <span className="text-gold-champagne font-bold">
                {status === 'calibrating'
                  ? 'Measuring Ambient Noise...'
                  : status === 'ready'
                  ? isSpeaking
                    ? 'Voice Detected'
                    : 'Awaiting Speech'
                  : status}
              </span>
            </div>

            {/* Level Meter */}
            <div className="space-y-1.5">
              <div className="relative h-3.5 w-full bg-surface-card rounded-full overflow-hidden p-0.5 border border-surface-border">
                {/* Noise Floor Marker */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-gold z-10 opacity-75"
                  style={{ left: `${noiseFloor}%` }}
                  title={`Ambient Noise Floor: ${noiseFloor}%`}
                />
                {/* Audio Level Bar */}
                <div
                  className={`h-full rounded-full transition-all duration-75 ${
                    isSpeaking
                      ? 'bg-gradient-to-r from-crimson to-crimson-glow shadow-glow-crimson'
                      : audioLevel > noiseFloor
                      ? 'bg-gold/80'
                      : 'bg-surface-borderLight'
                  }`}
                  style={{ width: `${Math.min(100, audioLevel)}%` }}
                />
              </div>

              <div className="flex justify-between text-[10px] font-mono text-muted px-0.5">
                <span>0 dB</span>
                <span className="text-gold font-mono">Noise Floor ({noiseFloor}%)</span>
                <span>Peak (100%)</span>
              </div>
            </div>

            {/* Status Messages */}
            {status === 'calibrating' && (
              <div className="flex items-center space-x-2 text-xs text-gold bg-gold/10 p-3 rounded-xl border border-gold/20">
                <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                <span>Measuring background acoustics... Please remain quiet for 1.5 seconds.</span>
              </div>
            )}

            {status === 'ready' && (
              <div className="space-y-2">
                <div
                  className={`flex items-center justify-between text-xs p-3 rounded-xl border transition-colors ${
                    isSpeaking || hasSpoken
                      ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                      : 'bg-surface-card border-surface-borderLight text-muted-light'
                  }`}
                >
                  <div className="flex items-center space-x-2">
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${isSpeaking || hasSpoken ? 'text-emerald-400' : 'text-gold'}`}
                    />
                    <span>
                      {isSpeaking
                        ? 'Speech detected! Acoustic signal is clear.'
                        : hasSpoken
                        ? 'Speech verified. Acoustic signal is optimal.'
                        : 'Microphone active. Say "Hello Samarth" to check your audio.'}
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-xs shrink-0">SNR: +{snr} dB</span>
                </div>
              </div>
            )}

            {status === 'error' && (
              <div className="flex items-start space-x-2 text-xs text-crimson-light bg-crimson/10 p-3 rounded-xl border border-crimson/20">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage || 'Failed to access microphone. Please check permissions.'}</span>
              </div>
            )}
          </div>

          {error && (
            <div className="flex items-start space-x-3 text-xs text-crimson-light bg-crimson/10 p-3.5 rounded-2xl border border-crimson/30">
              <AlertCircle className="w-5 h-5 text-crimson-light shrink-0 mt-0.5" />
              <div className="space-y-1 flex-1">
                <span className="font-semibold text-ivory">Unable to Start Interview Studio</span>
                <p className="text-muted-light leading-relaxed">{error}</p>
              </div>
            </div>
          )}

          <div className="flex items-start space-x-3 text-xs text-muted-light bg-surface-elevated/50 p-3.5 rounded-2xl border border-surface-border">
            <Volume2 className="w-4 h-4 text-gold shrink-0 mt-0.5" />
            <p>
              For optimal voice comprehension and minimal echo, use headphones and speak in a quiet room.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-surface-border bg-surface-card/90">
          <button
            onClick={() => startCalibration()}
            disabled={status === 'calibrating' || isStartingSession}
            className="flex items-center space-x-2 text-xs text-muted-light hover:text-ivory px-3 py-2 rounded-xl bg-surface-elevated hover:bg-surface-highlight border border-surface-border transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${status === 'calibrating' ? 'animate-spin' : ''}`} />
            <span>Recalibrate</span>
          </button>

          <div className="flex items-center space-x-3">
            <button
              onClick={handleClose}
              disabled={isStartingSession}
              className="text-xs text-muted-light hover:text-ivory px-4 py-2.5 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              onClick={handleProceed}
              disabled={status !== 'ready' || isStartingSession}
              className="flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-crimson to-rose-700 hover:from-crimson-glow hover:to-rose-600 disabled:opacity-50 shadow-glow-crimson transition"
            >
              {isStartingSession ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Connecting to LiveKit...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Enter Virtual Studio</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
