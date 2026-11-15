import { Camera, ImageUp, QrCode, RotateCcw, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import jsQR from "jsqr";
import { encodeChmed23a, parseMediplanQrPayload } from "../chmed23a";
import { initialMediplans } from "../data";
import { getFirstActivePeriodForToday } from "../mediplan-activity";
import { patientProfileId } from "../ordering";
import { T } from "../translations";
import type { Lang, Mediplan } from "../types";
import { DialogShell } from "./DialogShell";
import { MediplanDetailsView, MediplanViewToggle } from "./MediplanDetailsView";
import type { MediplanViewMode } from "./MediplanDetailsView";

function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export type ScanActivationTiming = "today" | "tomorrow" | "inactive";

interface ScanMediplanDialogProps {
  lang: Lang;
  mediplans: Mediplan[];
  periodTimes?: Record<string, string>;
  onClose: () => void;
  onImportMediplan: (plan: Mediplan, options: { replaceSamePatient: boolean }) => void;
}

export function ScanMediplanDialog({
  lang,
  mediplans,
  periodTimes,
  onClose,
  onImportMediplan,
}: ScanMediplanDialogProps) {
  const t = T[lang];
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [scannedPlan, setScannedPlan] = useState<Mediplan | null>(null);
  const [viewMode, setViewMode] = useState<MediplanViewMode>("compact");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [activationTiming, setActivationTiming] = useState<ScanActivationTiming>("today");
  const [planKind, setPlanKind] = useState<"replacement" | "supplemental">("replacement");

  const stopCamera = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const handleRawPayload = (raw: string) => {
    try {
      const todayKey = localDateKey(new Date());
      const parsed = parseMediplanQrPayload(raw, todayKey);
      setActivationTiming("today");
      setPlanKind("replacement");
      setScanError(null);
      stopCamera();
      setScannedPlan(parsed);
    } catch (_err) {
      setScanError(t.scanInvalidQr);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    setScanError(null);
    stopCamera();

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(t.scanCameraError);
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch (_envErr) {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch (_err) {
      setCameraError(t.scanCameraError);
    }
  };

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
    };
  }, []);

  useEffect(() => {
    if (!cameraActive || scannedPlan) return;

    let active = true;
    const interval = window.setInterval(() => {
      if (!active) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < HTMLMediaElement.HAVE_ENOUGH_DATA) return;

      const width = video.videoWidth;
      const height = video.videoHeight;
      if (!width || !height) return;

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, width, height);
      const imageData = ctx.getImageData(0, 0, width, height);
      const qr = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: "dontInvert",
      });
      if (qr?.data) {
        handleRawPayload(qr.data);
      }
    }, 150);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [cameraActive, scannedPlan]);

  const handleImageUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current || document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          setScanError(t.scanInvalidQr);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, img.width, img.height);
        const qr = jsQR(imageData.data, imageData.width, imageData.height);
        if (qr?.data) {
          handleRawPayload(qr.data);
        } else {
          setScanError(t.scanInvalidQr);
        }
      };
      img.onerror = () => setScanError(t.scanInvalidQr);
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const handleLoadSampleQr = () => {
    const sampleTemplate: Mediplan = {
      ...initialMediplans[0],
      chmed: {
        ...initialMediplans[0].chmed!,
        author: 1,
        documentCreatedAt: new Date().toISOString(),
        healthcarePerson: {
          fName: "Mara",
          lName: "Klein",
          gln: "7601000234567",
          zsr: "K123456",
        },
        healthcareOrganization: {
          name: "Hausarztpraxis Bärenplatz",
          street: "Bärenplatz 4",
          zip: "3011",
          city: "Bern",
          country: "CH",
          gln: "7601001999991",
        },
        remark: "Kontrolltermin in 3 Monaten",
      },
    };
    const encoded = encodeChmed23a(sampleTemplate);
    handleRawPayload(encoded);
  };

  const confirmImport = () => {
    if (!scannedPlan) return;
    const today = new Date();
    const todayKey = localDateKey(today);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowKey = localDateKey(tomorrow);

    const isActive = activationTiming !== "inactive";
    const todayWindow = activationTiming === "today" ? getFirstActivePeriodForToday(periodTimes, today) : null;
    const activeFrom =
      activationTiming === "tomorrow" || todayWindow?.startTomorrow ? tomorrowKey : todayKey;
    const fromPeriod =
      activationTiming === "today" && !todayWindow?.startTomorrow ? todayWindow?.fromPeriod : undefined;

    const finalPlan: Mediplan = {
      ...scannedPlan,
      importedAt: todayKey,
      isActive,
      activationType: isActive ? "auto" : "manual",
      activeFrom,
      activeUntil: null,
      activationPeriods: isActive
        ? [{ from: activeFrom, until: null, ...(fromPeriod ? { fromPeriod } : {}) }]
        : [],
      planKind,
    };

    onImportMediplan(finalPlan, {
      replaceSamePatient: isActive && planKind === "replacement",
    });
  };

  const scannedPatientId = scannedPlan ? patientProfileId(scannedPlan) : null;
  const hasExistingActiveForPatient = Boolean(
    scannedPatientId &&
      mediplans.some((mp) => mp.isActive && patientProfileId(mp) === scannedPatientId),
  );

  return (
    <DialogShell
      onClose={() => {
        stopCamera();
        onClose();
      }}
    >
      <canvas ref={canvasRef} className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
      />

      {!scannedPlan ? (
        <div className="min-h-0 space-y-4 overflow-y-auto px-6 pb-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">CHMED23A · eMediplan</p>
            <h2 className="text-3xl font-semibold" style={{ fontFamily: "Fraunces, serif" }}>
              {t.scanDialogTitle}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t.scanHint}</p>
          </div>

          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 border-border bg-[#1c231f]">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`size-full object-cover ${cameraActive ? "opacity-100" : "opacity-0"}`}
            />
            {cameraActive && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
                <div className="size-44 rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
              </div>
            )}
            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-5 text-center text-white/90">
                <QrCode size={42} className="text-white/70" />
                <p className="text-xs leading-relaxed text-white/80">
                  {cameraError || t.scanHint}
                </p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                >
                  <Camera size={15} /> {t.scanStartCamera}
                </button>
              </div>
            )}
          </div>

          {scanError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {scanError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-secondary py-3 px-3 text-sm font-semibold text-foreground"
            >
              <ImageUp size={16} /> {t.scanUploadImage}
            </button>
            <button
              type="button"
              onClick={handleLoadSampleQr}
              className="flex items-center justify-center gap-2 rounded-2xl border border-primary/30 bg-primary/10 py-3 px-3 text-sm font-semibold text-primary"
            >
              <Sparkles size={16} /> {t.scanDemoQr}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="shrink-0 space-y-2.5 px-6 pb-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-2xl font-semibold" style={{ fontFamily: "Fraunces, serif" }}>
                {t.scanDialogTitle}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setScannedPlan(null);
                  startCamera();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-3 py-1.5 text-xs font-semibold text-foreground"
              >
                <RotateCcw size={13} /> {t.scanRescan}
              </button>
            </div>
            <input
              value={scannedPlan.name}
              onChange={(e) => setScannedPlan((prev) => (prev ? { ...prev, name: e.target.value } : null))}
              className="w-full rounded-xl bg-input-background px-3 py-2 text-sm font-medium"
            />
            <MediplanViewToggle mode={viewMode} onChange={setViewMode} lang={lang} />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-6">
            <div className="space-y-3 py-2">
              <MediplanDetailsView
                plan={scannedPlan}
                lang={lang}
                mode={viewMode}
                compactVariant="schedule"
              />

              <section className="rounded-2xl border border-border bg-secondary/70 p-3.5 space-y-2.5">
                <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-muted-foreground">
                  {t.scanActivationTitle}
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { key: "today", label: t.scanActivateToday },
                      { key: "tomorrow", label: t.scanActivateTomorrow },
                      { key: "inactive", label: t.scanSaveInactive },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setActivationTiming(opt.key)}
                      className={`rounded-xl px-2 py-2 text-xs font-semibold transition-colors ${
                        activationTiming === opt.key
                          ? "bg-primary text-primary-foreground"
                          : "bg-card text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {activationTiming !== "inactive" && hasExistingActiveForPatient && (
                  <div className="pt-1 space-y-1.5">
                    <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-muted-foreground">
                      {t.scanPlanKindTitle}
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPlanKind("replacement")}
                        className={`rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors ${
                          planKind === "replacement"
                            ? "bg-primary text-primary-foreground"
                            : "bg-card text-foreground"
                        }`}
                      >
                        {t.scanPlanReplace}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlanKind("supplemental")}
                        className={`rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors ${
                          planKind === "supplemental"
                            ? "bg-primary text-primary-foreground"
                            : "bg-card text-foreground"
                        }`}
                      >
                        {t.scanPlanSupplement}
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>

          <div className="shrink-0 flex gap-2 px-6 pb-6 pt-3">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="flex-1 rounded-2xl border border-border py-2.5 text-sm"
            >
              {t.cancel}
            </button>
            <button
              type="button"
              onClick={confirmImport}
              className="flex-1 rounded-2xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground"
            >
              {t.scanImportConfirm}
            </button>
          </div>
        </>
      )}
    </DialogShell>
  );
}
