import { useState, useEffect, useRef, useCallback } from 'react';

export type MicCalibrationStatus = 'idle' | 'requesting' | 'calibrating' | 'ready' | 'error';

export interface MicDeviceInfo {
  deviceId: string;
  label: string;
}

export interface UseCalibratedMicResult {
  status: MicCalibrationStatus;
  errorMessage: string | null;
  audioLevel: number; // 0 - 100%
  noiseFloor: number; // Baseline ambient noise RMS (0 - 100)
  snr: number; // Signal-to-noise ratio in dB
  isSpeaking: boolean;
  devices: MicDeviceInfo[];
  selectedDeviceId: string;
  selectDevice: (deviceId: string) => void;
  startCalibration: () => Promise<void>;
  stop: () => void;
}

export function useCalibratedMic(): UseCalibratedMicResult {
  const [status, setStatus] = useState<MicCalibrationStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [noiseFloor, setNoiseFloor] = useState<number>(10);
  const [snr, setSnr] = useState<number>(0);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [devices, setDevices] = useState<MicDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');

  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const calibrationSamplesRef = useRef<number[]>([]);
  const isCalibratingRef = useRef<boolean>(false);

  // Full cleanup function to release microphone hardware lock
  const stop = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.stop();
      });
      streamRef.current = null;
    }

    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }

    analyserRef.current = null;
    isCalibratingRef.current = false;
    setAudioLevel(0);
    setIsSpeaking(false);
  }, []);

  // Fetch available audio input devices
  const refreshDevices = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const deviceList = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = deviceList
        .filter((d) => d.kind === 'audioinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${idx + 1}`
        }));
      setDevices(audioInputs);
      if (audioInputs.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(audioInputs[0].deviceId);
      }
    } catch {
      // Ignored if permissions not granted yet
    }
  }, [selectedDeviceId]);

  const startCalibration = useCallback(async () => {
    stop();
    setStatus('requesting');
    setErrorMessage(null);

    try {
      const constraints: MediaStreamConstraints = {
        audio: {
          deviceId: selectedDeviceId ? { exact: selectedDeviceId } : undefined,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      // Refresh devices with actual labels now that permission is granted
      await refreshDevices();

      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const audioContext = new AudioContextClass();
      audioContextRef.current = audioContext;

      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }

      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.5;
      analyserRef.current = analyser;

      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      // 1500ms ambient noise floor calibration window
      setStatus('calibrating');
      isCalibratingRef.current = true;
      calibrationSamplesRef.current = [];

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const startTime = Date.now();
      const calibrationDurationMs = 1500;

      const processAudio = () => {
        if (!analyserRef.current) return;

        analyserRef.current.getByteFrequencyData(dataArray);

        // Compute RMS audio energy
        let sumSquares = 0;
        for (let i = 0; i < bufferLength; i++) {
          const normalized = dataArray[i] / 255;
          sumSquares += normalized * normalized;
        }
        const rms = Math.sqrt(sumSquares / bufferLength);
        const currentLevel = Math.min(100, Math.round(rms * 150));
        setAudioLevel(currentLevel);

        if (isCalibratingRef.current) {
          calibrationSamplesRef.current.push(currentLevel);

          if (Date.now() - startTime >= calibrationDurationMs) {
            isCalibratingRef.current = false;
            // Compute baseline noise floor
            const samples = calibrationSamplesRef.current;
            const avgFloor = samples.length > 0 ? Math.round(samples.reduce((a, b) => a + b, 0) / samples.length) : 8;
            const finalFloor = Math.max(5, Math.min(30, avgFloor));
            setNoiseFloor(finalFloor);
            setStatus('ready');
          }
        } else {
          // Normal monitoring
          setNoiseFloor((prevFloor) => {
            const speechThreshold = prevFloor + 12;
            const speaking = currentLevel > speechThreshold;
            setIsSpeaking(speaking);

            // Calculate SNR (dB)
            const floorVal = Math.max(prevFloor, 1);
            const snrVal = Math.round(20 * Math.log10(Math.max(currentLevel, 1) / floorVal));
            setSnr(Math.max(0, snrVal));

            return prevFloor;
          });
        }

        animFrameRef.current = requestAnimationFrame(processAudio);
      };

      animFrameRef.current = requestAnimationFrame(processAudio);
    } catch (err: any) {
      stop();
      setStatus('error');
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setErrorMessage('Microphone access was denied. Please allow microphone permissions in browser settings.');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setErrorMessage('No microphone device found. Please connect an audio input device.');
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        setErrorMessage('Microphone is in use by another application. Please close other apps and try again.');
      } else {
        setErrorMessage(err.message || 'Failed to initialize microphone.');
      }
    }
  }, [selectedDeviceId, refreshDevices, stop]);

  const selectDevice = useCallback((deviceId: string) => {
    setSelectedDeviceId(deviceId);
  }, []);

  // Cleanup on unmount: MUST stop tracks and close AudioContext
  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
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
  };
}

