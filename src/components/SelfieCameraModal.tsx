import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, MapPin, X } from 'lucide-react';
import { formatDateDMY, getCurrentTimeHHMM, getTodayDateKey } from '../utils/format';

interface SelfieCameraModalProps {
  mode: 'clock_in' | 'clock_out';
  employeeName: string;
  onClose: () => void;
  onConfirm: (payload: {
    selfieDataUrl: string;
    location: string;
    notes: string;
  }) => Promise<void>;
}

export const SelfieCameraModal: React.FC<SelfieCameraModalProps> = ({
  mode,
  employeeName,
  onClose,
  onConfirm,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [location, setLocation] = useState('Kantor Pusat Jakarta');
  const [locating, setLocating] = useState(false);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);

  const locationRef = useRef(location);
  const notesRef = useRef(notes);
  locationRef.current = location;
  notesRef.current = notes;

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setCameraReady(false);
    stopStream();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Kamera browser langsung tidak tersedia di perangkat ini. Tekan tombol Buka Kamera Perangkat di bawah untuk langsung memotret dan menyimpan.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraReady(true);
      }
    } catch {
      setCameraError(
        'Izin kamera browser belum aktif. Tekan tombol Buka Kamera Perangkat di bawah untuk langsung mengarahkan ke kamera dan menyimpan.'
      );
    }
  }, [stopStream]);

  useEffect(() => {
    void startCamera();
    return () => {
      stopStream();
    };
  }, [startCamera, stopStream]);

  // Coba ambil koordinat GPS otomatis secara senyap jika diizinkan
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(5);
        const lng = pos.coords.longitude.toFixed(5);
        setLocation(`GPS (${lat}, ${lng})`);
      },
      () => {
        // Biarkan lokasi default tetap dipakai jika GPS ditolak/timeout
      },
      { timeout: 4000 }
    );
  }, []);

  const snapVideoDataUrl = (): string | null => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return null;

    const size = 420;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const minDim = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - minDim) / 2;
    const sy = (video.videoHeight - minDim) / 2;

    // Mirror horizontally for natural selfie orientation
    ctx.translate(size, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, minDim, minDim, 0, 0, size, size);

    return canvas.toDataURL('image/jpeg', 0.65);
  };

  const saveSelfieImmediately = async (dataUrl: string) => {
    setCaptureError(null);
    stopStream();
    setSubmitting(true);
    try {
      await onConfirm({
        selfieDataUrl: dataUrl,
        location: locationRef.current.trim() || 'Lokasi Perangkat',
        notes: notesRef.current.trim(),
      });
      onClose();
    } catch {
      setCaptureError('Gagal menyimpan foto presensi. Silakan coba lagi.');
      setSubmitting(false);
    }
  };

  // Ambil foto dari live kamera lalu langsung simpan & tutup
  const handleDirectSelfieAndSubmit = async () => {
    if (submitting) return;
    const dataUrl = snapVideoDataUrl();
    if (!dataUrl) {
      setCaptureError('Kamera belum siap. Tunggu sebentar atau gunakan Buka Kamera Perangkat.');
      return;
    }
    await saveSelfieImmediately(dataUrl);
  };

  // Ambil foto dari kamera perangkat (capture="user") lalu langsung simpan otomatis tanpa preview kedua
  const handleNativeCameraCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || submitting) return;

    setCaptureError(null);
    const reader = new FileReader();
    reader.onerror = () => {
      setCaptureError('Gagal membaca foto dari kamera. Silakan coba lagi.');
    };
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => {
        setCaptureError('Format foto tidak didukung. Silakan ambil foto ulang.');
      };
      img.onload = () => {
        const size = 420;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        const encoded = canvas.toDataURL('image/jpeg', 0.65);
        void saveSelfieImmediately(encoded);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleUseGPS = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(5);
        const lng = pos.coords.longitude.toFixed(5);
        setLocation(`GPS (${lat}, ${lng})`);
        setLocating(false);
      },
      () => {
        setLocating(false);
      },
      { timeout: 6000 }
    );
  };

  const isClockIn = mode === 'clock_in';
  const title = isClockIn ? 'Clock-in Kamera Selfie' : 'Clock-out Kamera Selfie';
  const todayFormatted = formatDateDMY(getTodayDateKey());
  const nowTime = getCurrentTimeHHMM();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 p-0 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="selfie-modal-title"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl max-h-[94vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="selfie-modal-title" className="text-base font-bold text-slate-900">
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
              {employeeName} · {todayFormatted} · {nowTime}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="Tutup kamera"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Live Camera Viewport */}
          <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
            {cameraError ? (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center text-white">
                <Camera className="h-10 w-10 text-teal-400" />
                <p className="mt-3 text-xs leading-relaxed text-slate-200">{cameraError}</p>
                <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-teal-700 px-5 py-3 text-xs font-bold text-white hover:bg-teal-800 min-h-[46px]">
                  <Camera className="h-4 w-4" />
                  <span>
                    {submitting ? 'Menyimpan Foto...' : 'Buka Kamera & Langsung Simpan'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="user"
                    disabled={submitting}
                    onChange={handleNativeCameraCapture}
                    className="sr-only"
                  />
                </label>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full -scale-x-100 object-cover"
                />
                {!cameraReady && (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75 text-xs text-slate-300">
                    Mengarahkan ke kamera depan...
                  </div>
                )}
              </>
            )}
          </div>

          {captureError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
            >
              {captureError}
            </div>
          )}

          {/* Location */}
          <div>
            <label htmlFor="selfie-loc" className="block text-xs font-semibold text-slate-700">
              Lokasi Presensi
            </label>
            <div className="mt-1.5 flex gap-2">
              <div className="relative flex-1">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="selfie-loc"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  maxLength={160}
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleUseGPS}
                disabled={locating}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                {locating ? 'Mencari...' : 'Pakai GPS'}
              </button>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="selfie-notes" className="block text-xs font-semibold text-slate-700">
              Catatan Singkat (Opsional)
            </label>
            <input
              id="selfie-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={200}
              placeholder={
                isClockIn
                  ? 'Contoh: Mulai tugas pagi di kantor pusat'
                  : 'Contoh: Pekerjaan hari ini selesai'
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          {/* Direct Capture & Auto-Save Actions */}
          <div className="flex flex-col gap-2.5 pt-1">
            {!cameraError && (
              <button
                type="button"
                disabled={!cameraReady || submitting}
                onClick={handleDirectSelfieAndSubmit}
                className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-bold text-white transition-all active:scale-[0.99] disabled:opacity-45 min-h-[50px] ${
                  isClockIn
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-slate-900 hover:bg-slate-800'
                }`}
              >
                <Camera className="h-4 w-4" />
                <span>
                  {submitting
                    ? 'Menyimpan Foto & Presensi...'
                    : isClockIn
                    ? 'Ambil Foto & Langsung Simpan (Clock-in)'
                    : 'Ambil Foto & Langsung Simpan (Clock-out)'}
                </span>
              </button>
            )}

            <label className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 min-h-[44px]">
              <Camera className="h-4 w-4 text-teal-700" />
              <span>
                {submitting
                  ? 'Menyimpan Foto...'
                  : 'Buka Kamera Perangkat (Foto & Langsung Simpan)'}
              </span>
              <input
                type="file"
                accept="image/*"
                capture="user"
                disabled={submitting}
                onChange={handleNativeCameraCapture}
                className="sr-only"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
