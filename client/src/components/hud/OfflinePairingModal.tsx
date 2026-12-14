import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { QRCodeSVG } from 'qrcode.react';
import {
  Camera,
  Check,
  Copy,
  QrCode,
  RefreshCw,
  UserCheck,
  Wifi,
  X,
} from 'lucide-react';
import { isOfflineSignalToken } from '../../network/OfflineQrRtcManager';
import { useGameStore } from '../../store/useGameStore';
import { copyTextSafe } from '../../utils/clipboard';

interface QrScannerProps {
  label: string;
  onScan: (token: string) => void;
  onCancel: () => void;
}

const QrCameraScanner: React.FC<QrScannerProps> = ({ label, onScan, onCancel }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [camError, setCamError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let stream: MediaStream | null = null;
    let timer: number | null = null;

    const startCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCamError(
          'Camera QR scanning needs HTTPS (or installed PWA). Paste the code below instead!'
        );
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play().catch(() => {});

        timer = window.setInterval(() => {
          if (!active || !videoRef.current || !canvasRef.current) return;
          const v = videoRef.current;
          if (v.readyState < 2 || v.videoWidth === 0 || v.videoHeight === 0) return;
          const c = canvasRef.current;
          if (c.width !== v.videoWidth || c.height !== v.videoHeight) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
          }
          const ctx = c.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(v, 0, 0, c.width, c.height);
          const img = ctx.getImageData(0, 0, c.width, c.height);
          const decoded = jsQR(img.data, img.width, img.height, {
            inversionAttempts: 'attemptBoth',
          });
          if (decoded?.data && isOfflineSignalToken(decoded.data)) {
            active = false;
            onScan(decoded.data.trim());
          }
        }, 120);
      } catch (err) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : 'Camera permission denied';
        setCamError(`Camera unavailable (${msg}). Use Copy/Paste below instead.`);
      }
    };

    startCamera();

    return () => {
      active = false;
      if (timer !== null) window.clearInterval(timer);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [onScan]);

  return (
    <div className="rounded-2xl bg-black/60 border border-sky-400/45 p-3 text-center">
      <div className="flex items-center justify-between text-xs font-bold text-sky-200 mb-2">
        <span className="inline-flex items-center gap-1.5">
          <Camera className="w-4 h-4 text-sky-400" />
          {label}
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[11px]"
        >
          Close Cam
        </button>
      </div>

      {camError ? (
        <div className="py-5 px-3 rounded-xl bg-rose-950/60 border border-rose-400/40 text-xs text-rose-200">
          {camError}
        </div>
      ) : (
        <div className="relative mx-auto max-w-[260px] aspect-[4/3] rounded-xl overflow-hidden border-2 border-emerald-400/60 bg-black">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full h-full object-cover"
          />
          <div className="pointer-events-none absolute inset-4 border-2 border-dashed border-amber-300/70 rounded-lg" />
        </div>
      )}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};

export const OfflinePairingModal: React.FC = () => {
  const open = useGameStore((s) => s.offlinePairingOpen);
  const role = useGameStore((s) => s.offlinePairingRole);
  const roomCode = useGameStore((s) => s.roomCode);
  const inviteToken = useGameStore((s) => s.offlineInviteToken);
  const replyToken = useGameStore((s) => s.offlineReplyToken);
  const activeSlot = useGameStore((s) => s.offlineActiveSlot);
  const slots = useGameStore((s) => s.offlineSlots);
  const busy = useGameStore((s) => s.offlineBusy);
  const modalError = useGameStore((s) => s.offlineModalError);
  const progression = useGameStore((s) => s.progression);

  const setOpen = useGameStore((s) => s.setOfflinePairingOpen);
  const prepareNextInvite = useGameStore((s) => s.prepareNextOfflineInvite);
  const applyGuestReply = useGameStore((s) => s.applyOfflineGuestReply);
  const acceptHostInvite = useGameStore((s) => s.acceptOfflineHostInvite);
  const setHasActiveFormInput = useGameStore((s) => s.setHasActiveFormInput);

  const [scanning, setScanning] = useState(false);
  const [pasteInput, setPasteInput] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setScanning(false);
      setPasteInput('');
      setCopied(false);
    }
  }, [open]);

  if (!open) return null;

  const connectedGuests = slots.filter((s) => s.status === 'connected').length;
  const totalDevices = 1 + connectedGuests;

  const handleCopy = async (text: string) => {
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const handleHostApply = async (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    setScanning(false);
    await applyGuestReply(clean);
    setPasteInput('');
  };

  const handleGuestAccept = async (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    setScanning(false);
    await acceptHostInvite(clean, progression.playerName || 'Guest');
    setPasteInput('');
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-lg rounded-3xl bg-[#1a1310] border border-amber-500/40 shadow-2xl p-4 sm:p-6 text-amber-100 my-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-300">
              <Wifi className="w-3.5 h-3.5" />
              Zero-Internet Wi-Fi Pairing
            </div>
            <h2 className="text-lg sm:text-xl font-black text-amber-50 mt-0.5">
              {role === 'host'
                ? `Offline Room ${roomCode ?? ''} (${totalDevices}/4 Devices)`
                : 'Join Offline Wi-Fi Room'}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-2 rounded-xl bg-black/40 hover:bg-black/65 text-amber-200 border border-amber-500/25"
            aria-label="Close Offline Pairing"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {modalError && (
          <div className="mt-3 rounded-xl bg-rose-950/80 border border-rose-400/50 px-3 py-2 text-xs text-rose-200">
            {modalError}
          </div>
        )}

        {role === 'host' ? (
          <div className="mt-4 space-y-3.5">
            {/* Connected Devices (Slots 2..4) */}
            <div className="grid grid-cols-3 gap-2">
              {slots.map((slot) => {
                const isConnected = slot.status === 'connected';
                const isSelected = activeSlot === slot.slotId && !isConnected;
                return (
                  <button
                    key={slot.slotId}
                    type="button"
                    disabled={busy || isConnected}
                    onClick={() => prepareNextInvite(slot.slotId)}
                    className={`rounded-xl border px-2 py-2 text-left transition ${
                      isConnected
                        ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                        : isSelected
                          ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                          : 'bg-black/40 border-amber-500/20 text-amber-200/75 hover:border-amber-400/50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-black uppercase">
                      <span>Device {slot.slotId}</span>
                      {isConnected && <UserCheck className="w-3.5 h-3.5 text-emerald-300" />}
                    </div>
                    <div className="text-xs font-bold truncate mt-0.5">
                      {isConnected
                        ? slot.playerName || 'Connected'
                        : isSelected
                          ? 'Pairing Now'
                          : 'Open Slot'}
                    </div>
                  </button>
                );
              })}
            </div>

            {totalDevices >= 4 ? (
              <div className="rounded-2xl bg-emerald-950/60 border border-emerald-400/50 p-4 text-center">
                <div className="text-sm font-black text-emerald-200">
                  All 4 Devices Connected!
                </div>
                <p className="text-xs text-emerald-100/80 mt-1">
                  Head into the Brass Service Lift whenever everyone is ready.
                </p>
              </div>
            ) : (
              <>
                {/* Step 1: Invite QR */}
                <div className="rounded-2xl bg-black/40 border border-amber-500/25 p-3">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-black text-amber-200">
                      Step 1: Guest Scans Host Invite (Device {activeSlot ?? 2})
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => prepareNextInvite(activeSlot ?? undefined)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-[11px] font-bold text-amber-200"
                    >
                      <RefreshCw className="w-3 h-3" /> New QR
                    </button>
                  </div>

                  {inviteToken ? (
                    <div className="flex flex-col sm:flex-row items-center gap-3">
                      <div className="p-2.5 bg-white rounded-2xl shrink-0">
                        <QRCodeSVG value={inviteToken} size={184} level="L" />
                      </div>
                      <div className="flex-1 text-left space-y-2 w-full">
                        <p className="text-xs text-amber-200/80 leading-snug">
                          On the guest phone/tablet, tap <strong>Join Offline QR</strong> and scan this code (no internet needed).
                        </p>
                        <button
                          type="button"
                          onClick={() => handleCopy(inviteToken)}
                          className="w-full py-2 px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 font-bold text-xs inline-flex items-center justify-center gap-1.5"
                        >
                          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copied ? 'Invite Code Copied!' : `Copy Invite Code (${inviteToken.length} chars)`}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 text-center text-xs text-amber-200/70">
                      Preparing Wi-Fi invite QR...
                    </div>
                  )}
                </div>

                {/* Step 2: Scan Guest Reply */}
                <div className="rounded-2xl bg-black/40 border border-sky-400/30 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-sky-200">
                      Step 2: Scan Guest Reply QR
                    </span>
                    <button
                      type="button"
                      disabled={busy || !inviteToken}
                      onClick={() => setScanning((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-[#0c161d] font-black text-xs"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      {scanning ? 'Hide Scanner' : 'Scan Reply QR'}
                    </button>
                  </div>

                  {scanning && (
                    <QrCameraScanner
                      label="Point at Guest's Reply QR"
                      onScan={(token) => {
                        void handleHostApply(token);
                      }}
                      onCancel={() => setScanning(false)}
                    />
                  )}

                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={pasteInput}
                      onFocus={() => setHasActiveFormInput(true)}
                      onBlur={() => setHasActiveFormInput(false)}
                      onChange={(e) => setPasteInput(e.target.value)}
                      placeholder="Or paste WW1:... guest reply code"
                      className="flex-1 min-w-0 px-2.5 py-2 rounded-xl bg-black/55 border border-amber-500/30 text-amber-100 text-xs font-mono"
                    />
                    <button
                      type="button"
                      disabled={busy || !pasteInput.trim()}
                      onClick={() => void handleHostApply(pasteInput)}
                      className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-black font-black text-xs shrink-0"
                    >
                      {busy ? 'Pairing...' : 'Connect'}
                    </button>
                  </div>
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1b120d] font-black text-sm"
            >
              Done ({totalDevices}/4 in Lobby) — Pair More Anytime
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-3.5">
            {!replyToken ? (
              <>
                <p className="text-xs text-amber-200/80 leading-relaxed">
                  Scan the Host's <strong>Step 1 Invite QR</strong> on the other phone/tablet (or paste its <code>WW1:</code> code). Make sure both devices are on the same Wi-Fi!
                </p>

                {scanning ? (
                  <QrCameraScanner
                    label="Scan Host's Step 1 Invite QR"
                    onScan={(token) => {
                      void handleGuestAccept(token);
                    }}
                    onCancel={() => setScanning(false)}
                  />
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setScanning(true)}
                    className="w-full py-3 px-4 rounded-2xl bg-sky-500 hover:bg-sky-400 text-[#0c161d] font-black text-sm inline-flex items-center justify-center gap-2"
                  >
                    <Camera className="w-4 h-4" />
                    Scan Host Invite QR with Camera
                  </button>
                )}

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={pasteInput}
                    onFocus={() => setHasActiveFormInput(true)}
                    onBlur={() => setHasActiveFormInput(false)}
                    onChange={(e) => setPasteInput(e.target.value)}
                    placeholder="Or paste WW1:... invite code from Host"
                    className="flex-1 min-w-0 px-2.5 py-2 rounded-xl bg-black/55 border border-amber-500/30 text-amber-100 text-xs font-mono"
                  />
                  <button
                    type="button"
                    disabled={busy || !pasteInput.trim()}
                    onClick={() => void handleGuestAccept(pasteInput)}
                    className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-black font-black text-xs shrink-0"
                  >
                    {busy ? 'Generating...' : 'Accept'}
                  </button>
                </div>
              </>
            ) : (
              <div className="rounded-2xl bg-black/45 border border-emerald-400/45 p-4 text-center space-y-3">
                <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase text-emerald-300">
                  <QrCode className="w-4 h-4" />
                  Step 2: Show This Reply QR to Host
                </div>
                <div className="mx-auto w-fit p-3 bg-white rounded-2xl">
                  <QRCodeSVG value={replyToken} size={210} level="L" />
                </div>
                <p className="text-xs text-amber-200/80">
                  Have the Host tap <strong>Scan Reply QR</strong> and scan this code. You will drop straight into the Lobby!
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(replyToken)}
                    className="flex-1 py-2 px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 font-bold text-xs inline-flex items-center justify-center gap-1.5"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Reply Code Copied!' : `Copy Reply Code (${replyToken.length} chars)`}
                  </button>
                  <button
                    type="button"
                    onClick={() => useGameStore.setState({ offlineReplyToken: null })}
                    className="px-3 py-2 rounded-xl bg-black/50 border border-amber-500/30 text-amber-200 font-bold text-xs"
                  >
                    Rescan
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
