import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Loader2, AlertCircle } from 'lucide-react';
import { transcribeAudioClip } from '../lib/api';
import type { VoiceEngine, VoiceLanguage } from '../types/models';

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

interface VoiceInputButtonProps {
  onTranscript: (text: string) => void;
  onInterim?: (text: string) => void;
  voiceLanguage: VoiceLanguage;
  onVoiceLanguageChange?: (lang: VoiceLanguage) => void;
  engine: VoiceEngine;
  showLangSelector?: boolean;
  compact?: boolean;
  disabled?: boolean;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

const VOICE_LANG_LABELS: Record<VoiceLanguage, string> = {
  'bn-BD': 'বাংলা (BD)',
  'bn-IN': 'বাংলা (IN)',
  'en-US': 'English',
};

export default function VoiceInputButton({
  onTranscript,
  onInterim,
  voiceLanguage,
  onVoiceLanguageChange,
  engine,
  showLangSelector = true,
  compact = false,
  disabled = false,
}: VoiceInputButtonProps) {
  const [status, setStatus] = useState<'idle' | 'listening' | 'transcribing'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const hasBrowserSpeech =
    typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const useGeminiRecorder = engine === 'gemini' || (engine === 'auto' && !hasBrowserSpeech);

  useEffect(() => {
    return () => {
      cleanupAll();
    };
  }, []);

  useEffect(() => {
    if (status === 'listening') {
      setSeconds(0);
      timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    } else if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [status]);

  function cleanupAll() {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop race
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    onInterim?.('');
  }

  async function startBrowserSpeech() {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) {
      await startGeminiRecording();
      return;
    }
    try {
      const recognition = new Ctor();
      recognition.lang = voiceLanguage;
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript ?? '';
          if (event.results[i].isFinal) {
            finalText += piece;
          } else {
            interim += piece;
          }
        }
        onInterim?.(interim.trim());
        if (finalText.trim()) {
          onTranscript(finalText.trim());
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setError('Microphone permission denied. Allow mic access in browser settings.');
        } else if (event.error === 'no-speech') {
          setError('No speech detected. Speak clearly and try again.');
        } else {
          setError(`Voice input error (${event.error}). Try switching Voice Engine to Gemini in Settings.`);
        }
        setStatus('idle');
        onInterim?.('');
      };

      recognition.onend = () => {
        setStatus('idle');
        onInterim?.('');
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      setError(null);
      setStatus('listening');
      recognition.start();
    } catch {
      setError('Could not start browser voice recognition.');
      setStatus('idle');
    }
  }

  async function startGeminiRecording() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Audio recording is not supported in this browser.');
      return;
    }
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const finalMime = (recorder.mimeType || 'audio/webm').split(';')[0];
        const blob = new Blob(chunksRef.current, { type: finalMime });
        chunksRef.current = [];

        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }

        if (blob.size < 400) {
          setStatus('idle');
          return;
        }

        setStatus('transcribing');
        try {
          const base64 = await blobToBase64(blob);
          const resp = await transcribeAudioClip({
            audioBase64: base64,
            mimeType: finalMime,
            languageHint: voiceLanguage,
          });
          if (resp.transcript) {
            onTranscript(resp.transcript);
          } else {
            setError('No spoken words were recognized.');
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Transcription failed.');
        } finally {
          setStatus('idle');
        }
      };

      setStatus('listening');
      recorder.start();
    } catch {
      setError('Microphone access was blocked or unavailable.');
      setStatus('idle');
    }
  }

  function handleToggle() {
    if (disabled || status === 'transcribing') return;
    if (status === 'listening') {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        return;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
        return;
      }
      setStatus('idle');
      return;
    }

    if (useGeminiRecorder) {
      void startGeminiRecording();
    } else {
      void startBrowserSpeech();
    }
  }

  const formatDuration = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <div className="inline-flex items-center gap-1.5">
        {showLangSelector && onVoiceLanguageChange && (
          <select
            aria-label="Voice typing language"
            value={voiceLanguage}
            onChange={(e) => onVoiceLanguageChange(e.target.value as VoiceLanguage)}
            disabled={status !== 'idle' || disabled}
            className="input-studio h-8 rounded-full px-2.5 text-xs font-medium text-ink-secondary disabled:opacity-50"
          >
            {(Object.keys(VOICE_LANG_LABELS) as VoiceLanguage[]).map((code) => (
              <option key={code} value={code}>
                {VOICE_LANG_LABELS[code]}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          onClick={handleToggle}
          disabled={disabled || status === 'transcribing'}
          title={
            status === 'listening'
              ? 'Stop voice typing'
              : useGeminiRecorder
              ? `Record voice clip (${VOICE_LANG_LABELS[voiceLanguage]}) via Gemini`
              : `Start live voice typing (${VOICE_LANG_LABELS[voiceLanguage]})`
          }
          className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald disabled:opacity-50 ${
            status === 'listening'
              ? 'btn-canva-gradient'
              : status === 'transcribing'
              ? 'border border-emerald/40 bg-emerald/12 text-deep-teal'
              : 'btn-secondary-studio'
          }`}
        >
          {status === 'listening' ? (
            <>
              <Square className="h-3 w-3 fill-current" />
              <span className="tabular-nums">Stop · {formatDuration(seconds)}</span>
            </>
          ) : status === 'transcribing' ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald" />
              <span>Transcribing</span>
            </>
          ) : (
            <>
              <Mic className="h-3.5 w-3.5 text-deep-teal" />
              {!compact && <span>Voice Type</span>}
            </>
          )}
        </button>
      </div>

      {error && (
        <span className="inline-flex max-w-xs items-center gap-1 text-[11px] text-[#881B25]">
          <AlertCircle className="h-3 w-3 shrink-0" />
          <span className="truncate" title={error}>
            {error}
          </span>
        </span>
      )}
    </div>
  );
}
