// The /memories page. One React tree, three screens: landing, capture, view.
// Camera uploads are open to anyone who scans the QR. Viewing the album is
// gated by a reception code checked against an allowlist file in the Azure
// container, so we do not touch the RSVP data from here.

import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { Memory } from '../types';
import {
  requestUploadUrl,
  uploadBlob,
  requestViewToken,
  fetchMemories,
} from '../services/memoriesService';

type Screen = 'landing' | 'capture' | 'view';
// 'preparing' covers compression and metadata reads that happen the moment a
// file is picked. 'staged' is ready to send.
type UploadStatus = 'preparing' | 'staged' | 'uploading' | 'done' | 'failed';

interface UploadItem {
  id: number;
  // Held until upload succeeds so a failed upload can be retried without the
  // user picking the file again. Dropped after done.
  file: File | null;
  preview: string;
  isVideo: boolean;
  status: UploadStatus;
  progress: number;
  error?: string;
}

const MAX_BYTES = 50 * 1024 * 1024;
const MAX_VIDEO_SECONDS = 15;
// Mirrors the server allowlist in lib/azureBlob.mjs.
const ACCEPT =
  'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,video/mp4,video/quicktime,video/webm';

// Resizes to the long edge given and re-encodes as JPEG. Returns the original
// file untouched when compression wouldn't help or can't be done in a canvas.
async function compressImage(file: File, maxDim = 2048, quality = 0.85): Promise<File> {
  if (!file.type.startsWith('image/')) return file;
  // GIF would lose animation; HEIC/HEIF cannot be decoded by a canvas in most
  // browsers. Let them through as-is and rely on the server size cap.
  if (file.type === 'image/gif' || file.type === 'image/heic' || file.type === 'image/heif') {
    return file;
  }

  const url = URL.createObjectURL(file);
  try {
    const img = document.createElement('img');
    img.decoding = 'async';
    img.src = url;
    try {
      await img.decode();
    } catch {
      return file;
    }

    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, w, h);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', quality);
    });
    // Skip the re-encoded version if it wouldn't be a meaningful saving.
    if (!blob || blob.size >= file.size * 0.9) return file;

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo';
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Reads the video's duration in seconds. Returns null if the browser cannot
// read it, in which case the caller falls back to the server size check.
async function videoDuration(file: File): Promise<number | null> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    (video as HTMLVideoElement & { playsInline: boolean }).playsInline = true;
    return await new Promise<number | null>((resolve) => {
      video.onloadedmetadata = () => {
        resolve(Number.isFinite(video.duration) ? video.duration : null);
      };
      video.onerror = () => resolve(null);
      video.src = url;
    });
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function isVideoContentType(contentType?: string): boolean {
  return (contentType ?? '').toLowerCase().startsWith('video/');
}

// ---------- Shared pieces ----------

const Header: React.FC = () => (
  <header className="pt-10 pb-8 px-6 text-center">
    <div className="space-y-2">
      <div className="font-cursive text-amber-600 text-2xl">The Union of</div>
      {/* gold-gradient on the cream background washes the name out. Solid
          gray with an amber ampersand matches the main site's navbar mark
          and reads clearly at a glance. */}
      <h1 className="text-4xl md:text-5xl font-serif italic font-bold tracking-tight text-gray-900">
        Praise <span className="text-amber-500 not-italic">&</span> Ezekiel
      </h1>
      <div className="text-[10px] uppercase tracking-[0.3em] text-gray-400">
        January 2027 · Lagos
      </div>
    </div>
  </header>
);

const BackButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gray-400 hover:text-amber-600 transition-colors rounded px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
  >
    <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
    </svg>
    Back
  </button>
);

// ---------- Landing ----------

const Landing: React.FC<{ onCapture: () => void; onView: () => void }> = ({ onCapture, onView }) => (
  <div className="w-full max-w-md space-y-5 animate-in fade-in duration-500">
    <p className="text-center text-gray-600 font-light leading-relaxed max-w-sm mx-auto pb-2">
      We hope you're having the time of your life with us. Share the moments
      you're loving, and take a peek at what everyone else is loving too.
    </p>

    <button
      type="button"
      onClick={onCapture}
      className="group w-full bg-white rounded-3xl border border-amber-100 shadow-sm hover:shadow-md hover:border-amber-300 transition-all p-6 flex items-center gap-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
    >
      <span className="shrink-0 w-14 h-14 rounded-2xl bg-amber-500 text-white flex items-center justify-center group-hover:scale-105 transition-transform" aria-hidden="true">
        <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-serif text-2xl text-gray-900">Capture a moment</span>
        <span className="block text-sm text-gray-500 font-light">Snap a photo and drop it in our album</span>
      </span>
      <svg className="w-5 h-5 text-amber-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
      </svg>
    </button>

    <button
      type="button"
      onClick={onView}
      className="group w-full bg-white rounded-3xl border border-amber-100 shadow-sm hover:shadow-md hover:border-amber-300 transition-all p-6 flex items-center gap-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
    >
      <span className="shrink-0 w-14 h-14 rounded-2xl bg-white border-2 border-amber-500 text-amber-600 flex items-center justify-center group-hover:scale-105 transition-transform" aria-hidden="true">
        <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-serif text-2xl text-gray-900">See the album</span>
        <span className="block text-sm text-gray-500 font-light">Peek at what everyone is sharing</span>
      </span>
      <svg className="w-5 h-5 text-amber-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
      </svg>
    </button>
  </div>
);

// ---------- Capture ----------

function errorMessageFor(status: string): string {
  switch (status) {
    case 'bad_type': return 'That file is not a supported image.';
    case 'too_big': return 'That photo is over 25 MB.';
    case 'slow_down': return 'Too many uploads at once. Give it a minute.';
    case 'unavailable': return 'Could not reach the server. Try again.';
    default: return 'Upload failed.';
  }
}

const Capture: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [items, setItems] = useState<UploadItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const nextId = useRef(1);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const libraryInputRef = useRef<HTMLInputElement>(null);

  // Preview URLs are object URLs that leak until revoked. Keep the latest list
  // in a ref so the one-time unmount effect can tear them all down, and the
  // batch upload can snapshot the current staged set without a stale closure.
  const itemsRef = useRef<UploadItem[]>([]);
  useEffect(() => { itemsRef.current = items; }, [items]);
  useEffect(() => () => {
    itemsRef.current.forEach((item) => URL.revokeObjectURL(item.preview));
  }, []);

  const addFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    // Add placeholders synchronously so the user sees thumbnails appear
    // straight away. Compression and metadata reads happen per-item below.
    const picked = Array.from(files).map((file) => {
      const id = nextId.current++;
      const isVideo = file.type.startsWith('video/');
      return {
        id,
        file,
        isVideo,
        preview: URL.createObjectURL(file),
      };
    });

    setItems((current) => [
      ...picked.map(({ id, preview, isVideo }) => ({
        id, file: null as File | null, preview, isVideo,
        status: 'preparing' as UploadStatus, progress: 0,
      })),
      ...current,
    ]);

    // Process in parallel: compress images, duration-check videos.
    picked.forEach(({ id, file, isVideo }) => {
      void (async () => {
        try {
          if (isVideo) {
            const duration = await videoDuration(file);
            if (duration !== null && duration > MAX_VIDEO_SECONDS) {
              setItems((current) =>
                current.map((it) =>
                  it.id === id
                    ? { ...it, status: 'failed', error: `Up to ${MAX_VIDEO_SECONDS} s videos.` }
                    : it
                )
              );
              return;
            }
            if (file.size > MAX_BYTES) {
              setItems((current) =>
                current.map((it) =>
                  it.id === id ? { ...it, status: 'failed', error: 'Video is too large.' } : it
                )
              );
              return;
            }
            setItems((current) =>
              current.map((it) => (it.id === id ? { ...it, file, status: 'staged' } : it))
            );
            return;
          }

          const compressed = await compressImage(file);
          // If the compressed preview is noticeably different, swap it in too.
          const newPreview = compressed === file ? null : URL.createObjectURL(compressed);
          if (compressed.size > MAX_BYTES) {
            setItems((current) =>
              current.map((it) =>
                it.id === id ? { ...it, status: 'failed', error: 'Photo is too large.' } : it
              )
            );
            if (newPreview) URL.revokeObjectURL(newPreview);
            return;
          }
          setItems((current) =>
            current.map((it) => {
              if (it.id !== id) return it;
              if (newPreview) URL.revokeObjectURL(it.preview);
              return { ...it, file: compressed, status: 'staged', preview: newPreview ?? it.preview };
            })
          );
        } catch {
          setItems((current) =>
            current.map((it) =>
              it.id === id ? { ...it, status: 'failed', error: 'Could not read that file.' } : it
            )
          );
        }
      })();
    });
  };

  const remove = (id: number) => {
    setItems((current) => {
      const target = current.find((it) => it.id === id);
      // An in-flight upload cannot be cancelled cleanly from here, so leave
      // it alone until it finishes. Everything else is free to remove.
      if (!target || target.status === 'uploading') return current;
      URL.revokeObjectURL(target.preview);
      return current.filter((it) => it.id !== id);
    });
  };

  const uploadOne = async (item: UploadItem) => {
    if (!item.file) return;
    const { file } = item;
    setItems((current) =>
      current.map((it) =>
        it.id === item.id ? { ...it, status: 'uploading', progress: 0, error: undefined } : it
      )
    );
    try {
      const response = await requestUploadUrl(file.type || 'image/jpeg', file.size);
      if (response.status !== 'ok' || !response.uploadUrl) {
        throw new Error(errorMessageFor(response.status));
      }
      await uploadBlob(response.uploadUrl, file, (fraction) => {
        setItems((current) =>
          current.map((it) => (it.id === item.id ? { ...it, progress: fraction } : it))
        );
      });
      setItems((current) =>
        current.map((it) =>
          it.id === item.id ? { ...it, status: 'done', progress: 1, file: null } : it
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Upload failed';
      setItems((current) =>
        current.map((it) =>
          it.id === item.id ? { ...it, status: 'failed', error: message } : it
        )
      );
    }
  };

  const uploadPending = async () => {
    // Everything that still has a file to send, which covers both freshly
    // staged items and ones that failed on a previous attempt.
    const pending = itemsRef.current.filter(
      (it) => (it.status === 'staged' || it.status === 'failed') && it.file
    );
    if (pending.length === 0) return;

    setIsUploading(true);
    // Parallel, since each PUT is independent. On mobile connections this
    // tends to be faster than a strict queue without overwhelming the pipe.
    await Promise.all(pending.map(uploadOne));
    setIsUploading(false);
  };

  const pending = items.filter((it) => it.status !== 'done');
  const done = items.filter((it) => it.status === 'done');
  const readyToSend = items.filter(
    (it) => (it.status === 'staged' || it.status === 'failed') && it.file
  );
  const preparingCount = items.filter((it) => it.status === 'preparing').length;

  return (
    <div className="w-full max-w-xl space-y-6 animate-in fade-in duration-500">
      <BackButton onClick={onBack} />

      <div className="text-center space-y-2">
        <h2 className="text-3xl font-serif text-gray-900">Share the fun</h2>
        <p className="text-gray-600 font-light leading-relaxed max-w-md mx-auto">
          Snap photos or record short videos (up to {MAX_VIDEO_SECONDS} s).
          Pick your favourites and send them together — we'll add them to the
          album for everyone to enjoy.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => cameraInputRef.current?.click()}
          disabled={isUploading}
          className="inline-flex items-center justify-center gap-3 bg-amber-500 text-white px-6 py-4 rounded-full font-bold uppercase tracking-widest text-sm hover:bg-amber-600 transition-all shadow-md active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          Photo or video
        </button>
        <button
          type="button"
          onClick={() => libraryInputRef.current?.click()}
          disabled={isUploading}
          className="inline-flex items-center justify-center gap-3 bg-white text-amber-600 border-2 border-amber-500 px-6 py-4 rounded-full font-bold uppercase tracking-widest text-sm hover:bg-amber-50 transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          From gallery
        </button>
        <input
          ref={cameraInputRef}
          type="file"
          accept={ACCEPT}
          capture="environment"
          multiple
          className="sr-only"
          onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }}
        />
        <input
          ref={libraryInputRef}
          type="file"
          accept={ACCEPT}
          multiple
          className="sr-only"
          onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }}
        />
      </div>

      {pending.length > 0 && (
        <div className="bg-white border border-amber-100 rounded-3xl p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-widest font-bold text-amber-600">
              {isUploading
                ? 'Uploading…'
                : preparingCount > 0 && readyToSend.length === 0
                  ? 'Preparing…'
                  : `${pending.length} ready to send`}
            </span>
            <span className="text-[10px] uppercase tracking-widest text-gray-400">
              Tap × to remove
            </span>
          </div>

          <ul className="grid grid-cols-3 sm:grid-cols-4 gap-3">
            {pending.map((item) => (
              <li key={item.id} className="relative aspect-square rounded-2xl overflow-hidden border border-amber-100 bg-amber-50/40">
                {item.isVideo ? (
                  <video
                    src={item.preview}
                    muted
                    playsInline
                    preload="metadata"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <img src={item.preview} alt="" className="absolute inset-0 w-full h-full object-cover" />
                )}

                {item.isVideo && item.status !== 'failed' && item.status !== 'preparing' && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 flex items-center justify-center pointer-events-none"
                  >
                    <span className="w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center backdrop-blur-sm">
                      <svg className="w-4 h-4 translate-x-[1px]" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </span>
                  </div>
                )}

                {item.status === 'preparing' && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center" aria-label="Preparing">
                    <svg className="w-5 h-5 text-white animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                    </svg>
                  </div>
                )}

                {(item.status === 'staged' || item.status === 'failed') && (
                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    aria-label="Remove"
                    className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center backdrop-blur-sm shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}

                {item.status === 'uploading' && (
                  <>
                    <div className="absolute inset-0 bg-black/30" aria-hidden="true" />
                    <div className="absolute inset-x-0 bottom-0 h-1 bg-black/20">
                      <div
                        className="h-full bg-amber-400 transition-all duration-150"
                        style={{ width: `${Math.round(item.progress * 100)}%` }}
                      />
                    </div>
                  </>
                )}

                {item.status === 'failed' && (
                  <div className="absolute inset-x-0 bottom-0 bg-red-600/90 text-white text-[10px] text-center py-1 px-1 leading-tight">
                    {item.error ?? 'Failed'}
                  </div>
                )}
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={uploadPending}
            disabled={isUploading || preparingCount > 0 || readyToSend.length === 0}
            className="w-full inline-flex items-center justify-center gap-3 bg-amber-500 text-white px-10 py-4 rounded-full font-bold uppercase tracking-widest text-sm hover:bg-amber-600 transition-all shadow-md active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
          >
            {isUploading ? (
              <>
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                </svg>
                Uploading
              </>
            ) : preparingCount > 0 && readyToSend.length === 0 ? (
              'Preparing…'
            ) : (
              <>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M12 4v12m0-12l-4 4m4-4l4 4" />
                </svg>
                {readyToSend.length === 0 ? 'Upload' : `Upload ${readyToSend.length}`}
              </>
            )}
          </button>
        </div>
      )}

      {done.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] uppercase tracking-widest font-bold text-amber-600/80">
              {done.length} already shared
            </span>
            <span className="font-cursive text-amber-500 text-base">Thank you</span>
          </div>
          <ul className="grid grid-cols-4 sm:grid-cols-6 gap-2">
            {done.map((item) => (
              <li key={item.id} className="relative aspect-square rounded-xl overflow-hidden border border-amber-100 bg-amber-50/40 opacity-80">
                {item.isVideo ? (
                  <video src={item.preview} muted playsInline preload="metadata" className="absolute inset-0 w-full h-full object-cover" />
                ) : (
                  <img src={item.preview} alt="" className="absolute inset-0 w-full h-full object-cover" />
                )}
                <div className="absolute top-1 right-1 w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center shadow" aria-label="Shared">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

// ---------- View ----------

const Lightbox: React.FC<{
  memories: Memory[];
  index: number;
  onChange: (index: number) => void;
  onClose: () => void;
}> = ({ memories, index, onChange, onClose }) => {
  const prev = useCallback(() => onChange((index - 1 + memories.length) % memories.length), [index, memories.length, onChange]);
  const next = useCallback(() => onChange((index + 1) % memories.length), [index, memories.length, onChange]);

  // Lock body scroll while the overlay is open, and restore on unmount.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prev, next, onClose]);

  const current = memories[index];
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo"
      className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        aria-label="Close"
        className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center backdrop-blur focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>

      {memories.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); prev(); }}
            aria-label="Previous"
            className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center backdrop-blur focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); next(); }}
            aria-label="Next"
            className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center backdrop-blur focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </>
      )}

      {isVideoContentType(current.contentType) ? (
        <video
          // key forces a fresh element when scrolling between videos, so the
          // previous one stops playing instead of continuing in the background.
          key={current.name}
          src={current.url}
          controls
          autoPlay
          playsInline
          className="max-w-full max-h-[85vh] rounded-lg shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        <img
          src={current.url}
          alt=""
          className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        />
      )}

      {memories.length > 1 && (
        <div className="absolute bottom-6 inset-x-0 text-center text-white/60 text-xs font-light tracking-widest">
          {index + 1} / {memories.length}
        </div>
      )}
    </div>
  );
};

const ViewGallery: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<'enter' | 'loading' | 'gallery'>('enter');
  const [error, setError] = useState<string | null>(null);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [token, setToken] = useState('');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (status === 'enter') inputRef.current?.focus({ preventScroll: true });
  }, [status]);

  const unlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setError('Enter your access code.');
      return;
    }
    setStatus('loading');
    setError(null);

    try {
      const tokenResult = await requestViewToken(trimmed);
      if (tokenResult.status === 'slow_down') {
        setError('That is a lot of tries at once. Give it a minute.');
        setStatus('enter');
        return;
      }
      if (tokenResult.status === 'unavailable') {
        setError('We could not check the code just now. Try again in a moment.');
        setStatus('enter');
        return;
      }
      if (tokenResult.status !== 'ok' || !tokenResult.token) {
        setError('That code is not on our list. Check your RSVP email.');
        setStatus('enter');
        return;
      }

      const list = await fetchMemories(tokenResult.token);
      if (list.status !== 'ok') {
        setError('We could not load the album. Try again in a moment.');
        setStatus('enter');
        return;
      }
      setToken(tokenResult.token);
      setMemories(list.photos ?? []);
      setStatus('gallery');
    } catch {
      setError('That did not go through. Check your connection and try again.');
      setStatus('enter');
    }
  };

  const refresh = useCallback(async () => {
    if (!token || refreshing) return;
    setRefreshing(true);
    try {
      const list = await fetchMemories(token);
      if (list.status === 'ok') {
        setMemories(list.photos ?? []);
      } else if (list.status === 'expired') {
        setToken('');
        setMemories([]);
        setStatus('enter');
        setError('Please enter your code again.');
      }
    } catch {
      // Silent; the user still has whatever we last loaded.
    } finally {
      setRefreshing(false);
    }
  }, [token, refreshing]);

  if (status !== 'gallery') {
    return (
      <div className="w-full max-w-md space-y-6 animate-in fade-in duration-500">
        <BackButton onClick={onBack} />

        <div className="text-center space-y-2">
          <h2 className="text-3xl font-serif text-gray-900">The album so far</h2>
          <p className="text-gray-600 font-light leading-relaxed max-w-sm mx-auto">
            Enter your reception code to see what everyone has been
            capturing.
          </p>
        </div>

        <form onSubmit={unlock} noValidate className="bg-white border border-amber-100 rounded-3xl p-6 shadow-sm space-y-4">
          <div>
            <label htmlFor="memories-code" className="text-[10px] uppercase tracking-widest font-bold text-amber-600 block mb-2 text-center">
              Access code
            </label>
            <input
              ref={inputRef}
              id="memories-code"
              type="text"
              inputMode="text"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="PEABCD"
              aria-invalid={Boolean(error)}
              className={`w-full bg-white border rounded-2xl px-5 py-4 text-gray-800 font-mono tracking-[0.3em] text-lg text-center placeholder:text-gray-300 placeholder:font-light placeholder:tracking-widest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 ${
                error ? 'border-red-400' : 'border-amber-200'
              }`}
            />
            <div role="alert">
              {error && <p className="text-red-600 text-sm mt-2 font-light text-center">{error}</p>}
            </div>
          </div>

          <button
            type="submit"
            disabled={status === 'loading'}
            className="w-full inline-flex items-center justify-center gap-3 bg-amber-500 text-white px-10 py-4 rounded-full font-bold uppercase tracking-widest text-sm hover:bg-amber-600 transition-all shadow-md active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
          >
            {status === 'loading' ? (
              <>
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                </svg>
                Opening
              </>
            ) : (
              'Open the album'
            )}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl space-y-5 animate-in fade-in duration-500">
      <div className="flex items-center justify-between gap-4">
        <BackButton onClick={onBack} />
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-400 font-light">
            {memories.length} {memories.length === 1 ? 'memory' : 'memories'}
          </span>
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="text-[10px] font-bold uppercase tracking-widest text-gray-400 hover:text-amber-600 transition-colors rounded px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 disabled:opacity-50"
          >
            {refreshing ? 'Refreshing' : 'Refresh'}
          </button>
        </div>
      </div>

      {memories.length === 0 ? (
        <div className="bg-white border border-amber-100 rounded-3xl p-12 text-center shadow-sm">
          <div className="font-cursive text-amber-500 text-3xl mb-2">Nothing yet</div>
          <p className="text-gray-500 font-light">No one has shared a photo so far. Check back a little later.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {memories.map((memory, index) => {
            const video = isVideoContentType(memory.contentType);
            return (
              <li key={memory.name}>
                <button
                  type="button"
                  onClick={() => setLightboxIndex(index)}
                  className="w-full aspect-square rounded-2xl overflow-hidden border border-amber-100 bg-amber-50/40 relative group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
                >
                  {video ? (
                    <video
                      src={memory.url}
                      muted
                      playsInline
                      preload="metadata"
                      className="absolute inset-0 w-full h-full object-cover transition-transform group-hover:scale-105"
                    />
                  ) : (
                    <img
                      src={memory.url}
                      alt=""
                      loading="lazy"
                      className="absolute inset-0 w-full h-full object-cover transition-transform group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" aria-hidden="true" />
                  {video && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 flex items-center justify-center pointer-events-none"
                    >
                      <span className="w-11 h-11 rounded-full bg-black/50 text-white flex items-center justify-center backdrop-blur-sm">
                        <svg className="w-5 h-5 translate-x-[1px]" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {lightboxIndex !== null && memories[lightboxIndex] && (
        <Lightbox
          memories={memories}
          index={lightboxIndex}
          onChange={setLightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  );
};

// ---------- Page shell ----------

const MemoriesPage: React.FC = () => {
  const [screen, setScreen] = useState<Screen>('landing');

  useEffect(() => {
    const suffix = screen === 'capture' ? ' · Capture' : screen === 'view' ? ' · Album' : '';
    document.title = `Memories${suffix} · Praise & Ezekiel`;
  }, [screen]);

  return (
    <div className="min-h-screen bg-[#fffaf5] flex flex-col">
      <Header />

      <main className="flex-1 flex flex-col items-center px-6 pb-16">
        {screen === 'landing' && (
          <Landing onCapture={() => setScreen('capture')} onView={() => setScreen('view')} />
        )}
        {screen === 'capture' && <Capture onBack={() => setScreen('landing')} />}
        {screen === 'view' && <ViewGallery onBack={() => setScreen('landing')} />}
      </main>

      <footer className="py-8 px-6 text-center space-y-2">
        <a
          href="/"
          className="text-[10px] uppercase tracking-[0.3em] text-gray-400 hover:text-amber-600 transition-colors"
        >
          www.praizandzikky.info
        </a>
        <div className="font-cursive text-amber-500 text-lg">#ALifetimeOfSunshine</div>
      </footer>
    </div>
  );
};

export default MemoriesPage;
