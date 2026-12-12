import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Upload,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import {
  TiltedGridHero,
  type TiltedGridImage,
} from '@/components/ui/tilted-grid-hero';
import RoomTwin3D from './components/RoomTwin3D';
import RiskDial from './components/RiskDial';
import PhotoHazardOverlay from './components/PhotoHazardOverlay';
import FixPlanPanel from './components/FixPlanPanel';
import { COPY, SPEECH_LANG_CODE } from './utils/i18n';
import {
  downscaleImageFile,
  loadSampleRoomPhoto,
  SAMPLE_ROOM_ASSETS,
  type PreparedImage,
} from './utils/image';
import {
  buildShareSummary,
  buildSpeechText,
  computeRiskScore,
  getCategoryHighestSeverity,
  sanitizeScanResult,
} from './utils/safety';
import type { AppPhase, Language, ScanResult } from './types';

const LANGUAGES: { code: Language; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'ms', label: 'Bahasa Melayu' },
  { code: 'zh', label: '中文' },
];

const HERO_IMAGES: TiltedGridImage[] = [
  {
    src: '/src/assets/images/hero_living_room_rug_1797051598725.jpg',
    alt: 'Sunlit Southeast Asian living room with teak wood floor and woven rug',
  },
  {
    src: '/src/assets/images/hero_bathroom_grabbar_1797051599181.jpg',
    alt: 'Accessible modern bathroom with matte floor tiles and stainless grab bar',
  },
  {
    src: '/src/assets/images/hero_hallway_lighting_1797051600907.jpg',
    alt: 'Well-lit home hallway at dusk with floor lamp and baseboard lighting',
  },
  {
    src: '/src/assets/images/hero_bedroom_bedside_1797051598342.jpg',
    alt: 'Elder-friendly bedroom with sturdy armchair and reachable bedside lamp',
  },
  {
    src: '/src/assets/images/hero_staircase_handrail_1797051598205.jpg',
    alt: 'Bright tropical home staircase with continuous wooden handrail and step lights',
  },
  {
    src: '/src/assets/images/hero_kitchen_floor_1797051601118.jpg',
    alt: 'Warm minimalist kitchen with dry matte limestone floor and afternoon sunlight',
  },
];

export default function App() {
  const [language, setLanguage] = useState<Language>('en');
  const [largeText, setLargeText] = useState(false);
  const [phase, setPhase] = useState<AppPhase>('idle');
  const [preparedImage, setPreparedImage] = useState<PreparedImage | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [fixedIds, setFixedIds] = useState<Set<string>>(new Set());
  const [selectedHazardId, setSelectedHazardId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);
  const lastPreparedRef = useRef<PreparedImage | null>(null);

  const copy = COPY[language];
  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const sampleThumbnails = useMemo(
    () => ({
      living: SAMPLE_ROOM_ASSETS.living,
      bathroom: SAMPLE_ROOM_ASSETS.bathroom,
    }),
    [],
  );

  useEffect(() => {
    const root = document.documentElement;
    if (largeText) {
      root.classList.add('large-text');
    } else {
      root.classList.remove('large-text');
    }
    root.lang = language === 'zh' ? 'zh-Hans' : language;
  }, [largeText, language]);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    return () => {
      stopSpeaking();
      activeAbortRef.current?.abort();
    };
  }, [stopSpeaking]);

  useEffect(() => {
    stopSpeaking();
  }, [language, stopSpeaking]);

  const runScan = useCallback(
    async (image: PreparedImage, targetLang: Language) => {
      activeAbortRef.current?.abort();
      const controller = new AbortController();
      activeAbortRef.current = controller;

      stopSpeaking();
      setPreparedImage(image);
      lastPreparedRef.current = image;
      setPhase('scanning');
      setErrorMessage(null);
      setScanResult(null);
      setFixedIds(new Set());
      setSelectedHazardId(null);
      setShareNotice(null);
      setAnnouncement(COPY[targetLang].scanningLabel);

      const clientTimeout = setTimeout(() => controller.abort(), 65000);

      try {
        const res = await fetch('/api/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: image.base64,
            mimeType: image.mimeType,
            language: targetLang,
          }),
          signal: controller.signal,
        });

        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            typeof payload.error === 'string' && payload.error
              ? payload.error
              : `Scan failed (${res.status})`,
          );
        }

        const sanitized = sanitizeScanResult(payload);
        setScanResult(sanitized);
        setSelectedHazardId(sanitized.hazards[0]?.id ?? null);
        setPhase('results');

        if (sanitized.roomType === 'not_a_room') {
          setAnnouncement(COPY[targetLang].notARoomTitle);
        } else {
          const score = computeRiskScore(sanitized.hazards);
          setAnnouncement(
            COPY[targetLang].announcementResults(
              sanitized.roomType,
              sanitized.hazards.length,
              score,
            ),
          );
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') {
          setErrorMessage('The scan took too long. Please try again.');
        } else {
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to scan this photo.',
          );
        }
        setPhase('error');
        setAnnouncement(COPY[targetLang].errorTitle);
      } finally {
        clearTimeout(clientTimeout);
      }
    },
    [stopSpeaking],
  );

  const handleFile = useCallback(
    async (file: File | undefined | null) => {
      if (!file) return;
      try {
        const prepared = await downscaleImageFile(file);
        await runScan(prepared, language);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Could not read image file.',
        );
        setPhase('error');
      }
    },
    [language, runScan],
  );

  const handleSampleRoom = useCallback(
    async (preset: 'living' | 'bathroom') => {
      try {
        const sample = await loadSampleRoomPhoto(preset);
        await runScan(sample, language);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Could not prepare sample photo.',
        );
        setPhase('error');
      }
    },
    [language, runScan],
  );

  const handleReset = useCallback(() => {
    activeAbortRef.current?.abort();
    stopSpeaking();
    setPhase('idle');
    setPreparedImage(null);
    setScanResult(null);
    setFixedIds(new Set());
    setSelectedHazardId(null);
    setErrorMessage(null);
    setShareNotice(null);
  }, [stopSpeaking]);

  const handleRetry = useCallback(() => {
    if (lastPreparedRef.current) {
      void runScan(lastPreparedRef.current, language);
    } else {
      handleReset();
    }
  }, [handleReset, language, runScan]);

  const handleSelectHazard = useCallback((id: string) => {
    setSelectedHazardId(id);
    const el = document.getElementById(`hazard-row-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, []);

  const handleToggleFix = useCallback(
    (id: string) => {
      setFixedIds((prev) => {
        const next = new Set(prev);
        const nowFixed = !next.has(id);
        if (nowFixed) next.add(id);
        else next.delete(id);

        if (scanResult) {
          const hazard = scanResult.hazards.find((h) => h.id === id);
          const projected = computeRiskScore(scanResult.hazards, next);
          if (hazard) {
            setAnnouncement(
              copy.announcementTicked(hazard.label, nowFixed, projected),
            );
          }
        }
        return next;
      });
    },
    [copy, scanResult],
  );

  const handleShare = useCallback(async () => {
    if (!scanResult) return;
    const summaryText = buildShareSummary(scanResult, fixedIds, language);

    try {
      if (navigator.share) {
        await navigator.share({
          title: `Langkah — ${scanResult.roomType}`,
          text: summaryText,
        });
        setShareNotice(copy.sharedSuccess);
        return;
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        return;
      }
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
      } else {
        const ta = document.createElement('textarea');
        ta.value = summaryText;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setShareNotice(copy.copiedSuccess);
    } catch {
      setShareNotice(copy.copiedSuccess);
    }
  }, [copy, fixedIds, language, scanResult]);

  const handleToggleSpeak = useCallback(() => {
    if (!speechSupported || !scanResult) return;
    if (isSpeaking) {
      stopSpeaking();
      return;
    }

    window.speechSynthesis.cancel();
    const text = buildSpeechText(scanResult, fixedIds, language);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = SPEECH_LANG_CODE[language];
    utterance.rate = 0.96;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, [fixedIds, isSpeaking, language, scanResult, speechSupported, stopSpeaking]);

  const currentScore = useMemo(
    () => (scanResult ? computeRiskScore(scanResult.hazards) : 0),
    [scanResult],
  );

  const projectedScore = useMemo(
    () => (scanResult ? computeRiskScore(scanResult.hazards, fixedIds) : 0),
    [scanResult, fixedIds],
  );

  const categoryStates = useMemo(
    () =>
      scanResult
        ? getCategoryHighestSeverity(scanResult.hazards, fixedIds)
        : {},
    [scanResult, fixedIds],
  );

  const isCompactHero = phase === 'results';

  return (
    <div
      className="min-h-screen flex flex-col bg-[#F6F1E7] text-[#1B1F23]"
      data-app-phase={phase}
    >
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        data-testid="live-announcement"
      >
        {announcement}
      </div>

      {/* Top Navigation & Accessibility Bar */}
      <header className="w-full border-b border-[#D4CBB9] bg-[#F6F1E7]">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-baseline gap-3">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                if (phase !== 'idle') handleReset();
              }}
              className="font-editorial text-2xl font-bold tracking-tight text-[#1B1F23] whitespace-nowrap shrink-0"
            >
              {copy.brand}
            </a>
            <span className="hidden md:inline text-sm text-[#474D54] whitespace-nowrap">
              {copy.tagline}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto justify-between sm:justify-end">
            <div
              role="group"
              aria-label={copy.languageGroupLabel}
              className="inline-flex border border-[#1B1F23] rounded-[4px] overflow-hidden bg-[#F6F1E7]"
            >
              {LANGUAGES.map((item) => {
                const active = language === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setLanguage(item.code)}
                    aria-pressed={active}
                    data-testid={`lang-${item.code}`}
                    className={`min-h-[48px] px-2.5 sm:px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#1B1F23] text-[#F6F1E7]'
                        : 'text-[#1B1F23] hover:bg-[#EFE8DA]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setLargeText((prev) => !prev)}
              aria-pressed={largeText}
              data-testid="large-text-toggle"
              className={`min-h-[48px] px-3.5 text-sm font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                largeText
                  ? 'bg-[#1B1F23] text-[#F6F1E7] border-[#1B1F23]'
                  : 'bg-[#F6F1E7] text-[#1B1F23] border-[#1B1F23] hover:bg-[#EFE8DA]'
              }`}
            >
              {copy.largeTextLabel}
            </button>
          </div>
        </div>
      </header>

      <main
        id="top"
        className="flex-1 w-full max-w-[1100px] mx-auto px-4 sm:px-6 py-6 sm:py-8"
      >
        {/* Hidden file inputs */}
        <input
          ref={uploadInputRef}
          type="file"
          accept="image/*"
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            void handleFile(file);
          }}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            void handleFile(file);
          }}
        />

        {/* Idle Hero: TiltedGridHero Curved Home Gallery + Snap & Scan CTAs */}
        {phase === 'idle' && (
          <>
            <section
              aria-label={copy.heroKicker}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                void handleFile(file);
              }}
            >
              <TiltedGridHero
                images={HERO_IMAGES}
                speed={4.5}
                tileHeight={22}
                axis={59}
                curve={78}
                fade={12}
                className={`h-[670px] sm:h-[680px] w-full border transition-colors bg-[#F6F1E7] ${
                  isDragging ? 'border-[#C2410C] bg-[#EFE8DA]' : 'border-[#D4CBB9]'
                }`}
              >
                <div className="relative z-10 flex h-full flex-col items-center justify-between py-5 sm:py-7 px-4 sm:px-6 text-center">
                  {/* Top Editorial Headline Block */}
                  <div className="max-w-2xl px-2">
                    <p className="text-sm font-semibold text-[#C2410C] tracking-tight">
                      {copy.heroKicker}
                    </p>
                    <h1 className="font-editorial text-[1.7rem] sm:text-5xl font-semibold tracking-tight leading-[1.08] text-[#1B1F23] mt-1 [text-wrap:balance]">
                      {copy.heroTitle}
                    </h1>
                    <p className="mt-2 text-[15px] sm:text-lg leading-snug text-[#474D54] max-w-xl mx-auto">
                      {copy.heroSubtitle}
                    </p>
                  </div>

                  {/* Bottom Snap & Scan Action Deck */}
                  <div className="w-full max-w-lg bg-[#F6F1E7] border border-[#D4CBB9] px-3.5 py-3 sm:px-5 sm:py-4">
                    <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        data-testid="take-photo-btn"
                        className="min-h-[48px] px-4 sm:px-5 py-2.5 rounded-[4px] bg-[#C2410C] text-[#F6F1E7] font-semibold text-sm sm:text-base inline-flex items-center gap-2 hover:bg-[#A63509] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Camera className="w-5 h-5" aria-hidden="true" />
                        <span>{copy.takePhoto}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => uploadInputRef.current?.click()}
                        data-testid="upload-photo-btn"
                        className="min-h-[48px] px-4 sm:px-5 py-2.5 rounded-[4px] border border-[#1B1F23] bg-[#F6F1E7] text-[#1B1F23] font-semibold text-sm sm:text-base inline-flex items-center gap-2 hover:bg-[#EFE8DA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Upload className="w-5 h-5" aria-hidden="true" />
                        <span>{copy.uploadPhoto}</span>
                      </button>
                    </div>
                    <p className="mt-2 text-xs sm:text-sm text-[#474D54]">
                      {copy.dropHint}
                    </p>
                  </div>
                </div>
              </TiltedGridHero>
            </section>

            {/* Interactive 3D Room Twin Preview + Instant Sample Rooms */}
            <section
              aria-labelledby="sample-rooms-heading"
              className="py-8 border-b border-[#D4CBB9] grid gap-8 lg:grid-cols-[1fr_1.05fr] items-start"
            >
              <RoomTwin3D
                phase={phase}
                categoryStates={categoryStates}
                categoryLabels={copy.categoryLabel}
                scanningLabel={copy.scanningLabel}
                twinLabel={copy.twinLabel}
                twinHint={copy.twinHint}
                compact={false}
              />

              <div>
                <h2
                  id="sample-rooms-heading"
                  className="font-editorial text-2xl font-semibold text-[#1B1F23]"
                >
                  {copy.sampleHeading}
                </h2>

                <div className="mt-4 grid gap-3">
                  <button
                    type="button"
                    onClick={() => void handleSampleRoom('living')}
                    data-testid="sample-living-btn"
                    className="group text-left border border-[#D4CBB9] bg-[#EFE8DA]/45 hover:border-[#1B1F23] hover:bg-[#EFE8DA] transition-colors p-3 flex items-center gap-4 min-h-[48px] cursor-pointer"
                  >
                    {sampleThumbnails && (
                      <img
                        src={sampleThumbnails.living}
                        alt=""
                        aria-hidden="true"
                        className="w-28 h-20 object-cover border border-[#D4CBB9] shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-editorial text-lg font-semibold text-[#1B1F23] flex items-center gap-2">
                        <span>{copy.sampleLivingRoom}</span>
                        <ArrowRight
                          className="w-4 h-4 opacity-60 group-hover:translate-x-0.5 transition-transform"
                          aria-hidden="true"
                        />
                      </p>
                      <p className="text-sm text-[#474D54] mt-0.5">
                        {copy.sampleLivingSub}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleSampleRoom('bathroom')}
                    data-testid="sample-bathroom-btn"
                    className="group text-left border border-[#D4CBB9] bg-[#EFE8DA]/45 hover:border-[#1B1F23] hover:bg-[#EFE8DA] transition-colors p-3 flex items-center gap-4 min-h-[48px] cursor-pointer"
                  >
                    {sampleThumbnails && (
                      <img
                        src={sampleThumbnails.bathroom}
                        alt=""
                        aria-hidden="true"
                        className="w-28 h-20 object-cover border border-[#D4CBB9] shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-editorial text-lg font-semibold text-[#1B1F23] flex items-center gap-2">
                        <span>{copy.sampleBathroom}</span>
                        <ArrowRight
                          className="w-4 h-4 opacity-60 group-hover:translate-x-0.5 transition-transform"
                          aria-hidden="true"
                        />
                      </p>
                      <p className="text-sm text-[#474D54] mt-0.5">
                        {copy.sampleBathroomSub}
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            </section>

            {/* 3-Step Editorial Value Strip */}
            <section
              aria-label="How Langkah works"
              className="py-7 grid gap-6 md:grid-cols-3 md:divide-x md:divide-[#D4CBB9]"
            >
              <div className="md:pr-6">
                <p className="font-editorial text-lg font-bold text-[#C2410C] tabular-nums">
                  {copy.step1Num}
                </p>
                <h3 className="font-editorial text-xl font-semibold text-[#1B1F23] mt-1">
                  {copy.step1Title}
                </h3>
                <p className="text-base text-[#474D54] mt-1">
                  {copy.step1Body}
                </p>
              </div>
              <div className="md:px-6">
                <p className="font-editorial text-lg font-bold text-[#7C500A] tabular-nums">
                  {copy.step2Num}
                </p>
                <h3 className="font-editorial text-xl font-semibold text-[#1B1F23] mt-1">
                  {copy.step2Title}
                </h3>
                <p className="text-base text-[#474D54] mt-1">
                  {copy.step2Body}
                </p>
              </div>
              <div className="md:pl-6">
                <p className="font-editorial text-lg font-bold text-[#1F5B32] tabular-nums">
                  {copy.step3Num}
                </p>
                <h3 className="font-editorial text-xl font-semibold text-[#1B1F23] mt-1">
                  {copy.step3Title}
                </h3>
                <p className="text-base text-[#474D54] mt-1">
                  {copy.step3Body}
                </p>
              </div>
            </section>
          </>
        )}

        {/* Active Studio Header + 3D Room Twin for Scanning / Results / Error */}
        {phase !== 'idle' && (
          <section
            aria-label={copy.twinLabel}
            className="grid gap-8 items-center pb-6 border-b border-[#D4CBB9] lg:grid-cols-[1fr_430px]"
          >
            <div>
              {phase === 'results' ? (
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#474D54]">
                      {copy.tagline}
                    </p>
                    <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1B1F23] mt-0.5">
                      {scanResult?.roomType === 'not_a_room'
                        ? copy.notARoomTitle
                        : scanResult?.roomType}
                    </h1>
                    {scanResult?.summary && scanResult.roomType !== 'not_a_room' && (
                      <p className="mt-1.5 text-base text-[#474D54] max-w-xl">
                        {scanResult.summary}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleReset}
                    data-testid="scan-another-btn"
                    className="min-h-[48px] px-4 py-2.5 rounded-[4px] border border-[#1B1F23] text-[#1B1F23] font-medium text-base inline-flex items-center gap-2 hover:bg-[#EFE8DA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>{copy.scanAnother}</span>
                  </button>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-semibold text-[#C2410C]">
                    {copy.heroKicker}
                  </p>
                  <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1B1F23] mt-1">
                    {phase === 'scanning' ? copy.scanningLabel : copy.errorTitle}
                  </h1>
                  <p className="mt-1.5 text-base text-[#474D54]">
                    {phase === 'scanning' ? copy.scanningSub : errorMessage}
                  </p>
                </div>
              )}
            </div>

            <RoomTwin3D
              phase={phase}
              categoryStates={categoryStates}
              categoryLabels={copy.categoryLabel}
              scanningLabel={copy.scanningLabel}
              twinLabel={copy.twinLabel}
              twinHint={copy.twinHint}
              compact={isCompactHero}
            />
          </section>
        )}

        {/* Phase 2: Scanning State */}
        {phase === 'scanning' && (
          <section
            aria-label={copy.scanningLabel}
            className="mt-8 py-8 border-b border-[#D4CBB9] grid gap-6 md:grid-cols-[280px_1fr] items-center"
          >
            {preparedImage && (
              <div className="border border-[#1B1F23] bg-[#EFE8DA] overflow-hidden">
                <img
                  src={preparedImage.dataUrl}
                  alt="Selected room preview"
                  className="w-full h-auto block opacity-85"
                />
              </div>
            )}
            <div>
              <h2 className="font-editorial text-3xl font-semibold text-[#1B1F23]">
                {copy.scanningLabel}
              </h2>
              <p className="mt-2 text-lg text-[#474D54]">
                {copy.scanningSub}
              </p>
              <p className="mt-1 text-sm text-[#474D54]">{copy.scanningEta}</p>
            </div>
          </section>
        )}

        {/* Phase 3: Error State with Retry */}
        {phase === 'error' && (
          <section
            role="alert"
            className="mt-8 p-6 border-l-[6px] border-[#C2410C] bg-[#EFE8DA]"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="w-6 h-6 text-[#C2410C] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#1B1F23]">
                  {copy.errorTitle}
                </h2>
                <p className="mt-1.5 text-base text-[#474D54]">
                  {errorMessage}
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleRetry}
                    data-testid="retry-scan-btn"
                    className="min-h-[48px] px-5 py-2.5 rounded-[4px] bg-[#1B1F23] text-[#F6F1E7] font-medium text-base hover:bg-[#31373E] transition-colors cursor-pointer"
                  >
                    {copy.retry}
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="min-h-[48px] px-5 py-2.5 rounded-[4px] border border-[#1B1F23] text-[#1B1F23] font-medium text-base hover:bg-[#E4DBCA] transition-colors cursor-pointer"
                  >
                    {copy.scanAnother}
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Phase 4: Results View */}
        {phase === 'results' && scanResult && preparedImage && (
          <div className="mt-8">
            {scanResult.roomType === 'not_a_room' ? (
              <section
                className="p-6 border-l-[6px] border-[#B7791F] bg-[#EFE8DA]"
                data-testid="not-a-room-panel"
              >
                <h2 className="font-editorial text-2xl font-semibold text-[#1B1F23]">
                  {copy.notARoomTitle}
                </h2>
                <p className="mt-2 text-base text-[#474D54] max-w-2xl">
                  {copy.notARoomBody}
                </p>
                <button
                  type="button"
                  onClick={handleReset}
                  className="mt-5 min-h-[48px] px-5 py-2.5 rounded-[4px] bg-[#1B1F23] text-[#F6F1E7] font-medium text-base hover:bg-[#31373E] transition-colors cursor-pointer"
                >
                  {copy.scanAnother}
                </button>
              </section>
            ) : (
              <div className="grid gap-8 lg:grid-cols-[1.08fr_1fr] items-start">
                <div className="lg:sticky lg:top-6">
                  <PhotoHazardOverlay
                    imageSrc={preparedImage.dataUrl}
                    roomType={scanResult.roomType}
                    hazards={scanResult.hazards}
                    fixedIds={fixedIds}
                    selectedHazardId={selectedHazardId}
                    onSelectHazard={handleSelectHazard}
                    copy={copy}
                  />
                </div>

                <div>
                  <RiskDial
                    currentScore={currentScore}
                    projectedScore={projectedScore}
                    hasFixedAny={fixedIds.size > 0}
                    copy={copy}
                  />

                  {scanResult.hazards.length === 0 ? (
                    <section
                      className="mt-6 p-6 border-l-[6px] border-[#2F7D46] bg-[#EFE8DA]"
                      data-testid="zero-hazards-panel"
                    >
                      <div className="flex items-start gap-3">
                        <CheckCircle2
                          className="w-6 h-6 text-[#1F5B32] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div>
                          <h2 className="font-editorial text-2xl font-semibold text-[#1B1F23]">
                            {copy.zeroHazardsTitle}
                          </h2>
                          <p className="mt-1.5 text-base text-[#474D54]">
                            {copy.zeroHazardsBody}
                          </p>
                        </div>
                      </div>
                    </section>
                  ) : (
                    <FixPlanPanel
                      hazards={scanResult.hazards}
                      fixedIds={fixedIds}
                      selectedHazardId={selectedHazardId}
                      onToggleFix={handleToggleFix}
                      onSelectHazard={handleSelectHazard}
                      onShare={handleShare}
                      shareNotice={shareNotice}
                      onToggleSpeak={handleToggleSpeak}
                      isSpeaking={isSpeaking}
                      speechSupported={speechSupported}
                      copy={copy}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="w-full border-t border-[#D4CBB9] mt-8">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-5">
          <p className="text-sm text-[#474D54]">{copy.footerDisclaimer}</p>
        </div>
      </footer>
    </div>
  );
}
