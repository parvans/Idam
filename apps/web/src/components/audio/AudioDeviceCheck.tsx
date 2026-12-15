'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, ShieldCheck, Volume2 } from 'lucide-react';
import { SpatialAudioClient } from '@/audio/SpatialAudioClient';

interface AudioDeviceCheckProps {
  selectedMicId: string;
  selectedSpeakerId: string;
  onMicChange: (deviceId: string) => void;
  onSpeakerChange: (deviceId: string) => void;
}

export function AudioDeviceCheck({
  selectedMicId,
  selectedSpeakerId,
  onMicChange,
  onSpeakerChange,
}: AudioDeviceCheckProps) {
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [speakers, setSpeakers] = useState<MediaDeviceInfo[]>([]);
  const [testingMic, setTestingMic] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [chimePlayed, setChimePlayed] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const chimeClientRef = useRef<SpatialAudioClient | null>(null);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return;
    }
    navigator.mediaDevices
      .enumerateDevices()
      .then((devices) => {
        setMics(devices.filter((d) => d.kind === 'audioinput'));
        setSpeakers(devices.filter((d) => d.kind === 'audiooutput'));
      })
      .catch(() => {
        // Fallback silently to default device labels
      });

    return () => {
      stopMicTest();
      chimeClientRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopMicTest = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    setTestingMic(false);
    setMicLevel(0);
  };

  const toggleMicTest = async () => {
    if (testingMic) {
      stopMicTest();
      return;
    }
    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Browser microphone API unavailable — demo simulation will be used.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio:
          selectedMicId && selectedMicId !== 'default'
            ? { deviceId: { exact: selectedMicId } }
            : true,
      });
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      setTestingMic(true);

      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const val = (data[i] - 128) / 128;
          sum += val * val;
        }
        const rms = Math.sqrt(sum / data.length);
        setMicLevel(Math.min(1, rms * 4.5));
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setMicError('Microphone permission declined. You can still enter muted and test audio.');
    }
  };

  const handlePlayChime = () => {
    if (!chimeClientRef.current) {
      chimeClientRef.current = new SpatialAudioClient();
    }
    chimeClientRef.current.playGentleKnockChime();
    setChimePlayed(true);
    setTimeout(() => setChimePlayed(false), 1200);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-hearth-stone bg-white p-5 shadow-card">
      <div className="flex items-start gap-3 rounded-xl bg-hearth-cream/90 p-3.5 text-sm text-hearth-bark">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-hearth-sage" />
        <div>
          <p className="font-semibold text-hearth-ink">Privacy by Default</p>
          <p className="text-xs text-hearth-bark/80">
            Your mic and camera never turn on automatically. You always join muted and control
            every walk-up connection.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5 text-xs font-medium text-hearth-bark">
          <span>Microphone</span>
          <select
            value={selectedMicId}
            onChange={(e) => onMicChange(e.target.value)}
            className="w-full rounded-xl border border-hearth-stone bg-hearth-cream/40 px-3 py-2 text-sm text-hearth-ink focus:border-hearth-ember focus:outline-none"
          >
            <option value="default">System Default Microphone</option>
            {mics.map((mic, i) => (
              <option key={mic.deviceId || i} value={mic.deviceId}>
                {mic.label || `Microphone ${i + 1}`}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5 text-xs font-medium text-hearth-bark">
          <span>Speaker / Headphones</span>
          <select
            value={selectedSpeakerId}
            onChange={(e) => onSpeakerChange(e.target.value)}
            className="w-full rounded-xl border border-hearth-stone bg-hearth-cream/40 px-3 py-2 text-sm text-hearth-ink focus:border-hearth-ember focus:outline-none"
          >
            <option value="default">System Default Output</option>
            {speakers.map((spk, i) => (
              <option key={spk.deviceId || i} value={spk.deviceId}>
                {spk.label || `Speaker ${i + 1}`}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="button"
          onClick={toggleMicTest}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            testingMic
              ? 'bg-hearth-rose text-white'
              : 'bg-hearth-sand text-hearth-ink hover:bg-hearth-stone'
          }`}
        >
          {testingMic ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          {testingMic ? 'Stop Mic Test' : 'Test Microphone'}
        </button>

        <button
          type="button"
          onClick={handlePlayChime}
          className="inline-flex items-center gap-2 rounded-xl border border-hearth-stone bg-white px-4 py-2 text-sm font-semibold text-hearth-ink transition hover:bg-hearth-cream"
        >
          <Volume2 className="h-4 w-4 text-hearth-ember" />
          {chimePlayed ? 'Chime Played!' : 'Play Test Chime'}
        </button>

        <div className="flex flex-1 items-center gap-2 min-w-[140px]">
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-hearth-sand">
            <div
              className="h-full rounded-full bg-hearth-sage transition-all duration-75"
              style={{ width: `${Math.round(micLevel * 100)}%` }}
            />
          </div>
          <span className="w-9 text-right font-mono text-xs text-hearth-bark/70">
            {Math.round(micLevel * 100)}%
          </span>
        </div>
      </div>

      {micError && <p className="text-xs text-hearth-amber font-medium">{micError}</p>}
    </div>
  );
}
