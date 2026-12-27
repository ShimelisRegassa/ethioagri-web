'use client';

import { useEffect, useState } from 'react';
import { Download, ExternalLink, FileText, Image as ImageIcon, Loader2, Lock, X } from 'lucide-react';
import { fetchAuthorizedAssetBlob, resolveAssetUrl } from '@/lib/api';

interface AuthorizedAssetProps {
  url?: string | null;
  label?: string;
  compact?: boolean;
  className?: string;
}

function looksLikeImageUrl(url: string, mime?: string): boolean {
  if (mime && mime.startsWith('image/')) return true;
  return /\.(jpe?g|png|webp|gif)(\?|#|$)/i.test(url);
}

/**
 * Persistently loads protected and public platform attachments (images, PDFs, DOC/DOCX)
 * using Bearer auth + credentials so sender and recipient see thumbnails and downloadable
 * files reliably after refreshes, logouts, and across devices.
 */
export function AuthorizedAsset({ url, label, compact = false, className = '' }: AuthorizedAssetProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('');
  const [filename, setFilename] = useState<string>(label || 'Attachment');
  const [loading, setLoading] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    let active = true;
    let createdObjUrl: string | null = null;

    if (!url) {
      setBlobUrl(null);
      setBlocked(false);
      return;
    }

    // Direct static public assets (like /images/...) don't need authenticated blob fetch
    if (!url.startsWith('/api/v1/uploads/')) {
      setBlobUrl(resolveAssetUrl(url));
      setMimeType(looksLikeImageUrl(url) ? 'image/jpeg' : 'application/octet-stream');
      setFilename(label || url.split('/').pop() || 'Attachment');
      return;
    }

    setLoading(true);
    setBlocked(false);

    fetchAuthorizedAssetBlob(url)
      .then((res) => {
        if (!active) {
          if (res?.blobUrl) URL.revokeObjectURL(res.blobUrl);
          return;
        }
        if (!res) {
          setBlocked(true);
          setBlobUrl(null);
          return;
        }
        createdObjUrl = res.blobUrl;
        setBlobUrl(res.blobUrl);
        setMimeType(res.mimeType);
        setFilename(label || res.filename);
      })
      .catch(() => {
        if (active) setBlocked(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdObjUrl) {
        URL.revokeObjectURL(createdObjUrl);
      }
    };
  }, [url, label]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen]);

  if (!url) return null;

  if (loading) {
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600 ${className}`}>
        <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-700" />
        <span>Loading attachment...</span>
      </span>
    );
  }

  if (blocked || !blobUrl) {
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs text-amber-800 ${className}`}>
        <Lock className="h-3.5 w-3.5 shrink-0" />
        <span>{label || 'Attachment unavailable'}</span>
      </span>
    );
  }

  const isImg = looksLikeImageUrl(url, mimeType);

  if (isImg) {
    return (
      <>
        <div className={`inline-flex flex-col gap-1 ${className}`}>
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="group relative overflow-hidden rounded-xl border border-emerald-200 bg-white text-left shadow-sm transition hover:border-brand-500"
          >
            <img
              src={blobUrl}
              alt={filename}
              className={compact ? 'h-16 w-24 object-cover' : 'max-h-48 w-full max-w-xs object-cover'}
            />
            <span className="flex items-center gap-1 bg-slate-900/75 px-2 py-0.5 text-[10px] font-semibold text-white">
              <ImageIcon className="h-3 w-3" />
              <span className="max-w-[160px] truncate">{filename}</span>
            </span>
          </button>
        </div>

        {lightboxOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={filename}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
            onClick={() => setLightboxOpen(false)}
          >
            <div
              className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl bg-white p-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-2 flex items-center justify-between gap-4 border-b border-slate-100 pb-2">
                <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-800">{filename}</span>
                <div className="flex items-center gap-2">
                  <a
                    href={blobUrl}
                    download={filename}
                    className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-brand-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(false)}
                    className="rounded-lg border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
                    aria-label="Close preview"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <img src={blobUrl} alt={filename} className="max-h-[75vh] w-auto rounded-lg object-contain mx-auto" />
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <div className={`inline-flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs ${className}`}>
      <FileText className="h-4 w-4 shrink-0 text-brand-700" />
      <span className="max-w-[180px] truncate font-semibold text-slate-800">{filename}</span>
      <a
        href={blobUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 font-bold text-brand-700 border border-emerald-200 hover:bg-emerald-100"
      >
        <ExternalLink className="h-3 w-3" />
        <span>Open</span>
      </a>
      <a
        href={blobUrl}
        download={filename}
        className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2 py-0.5 font-bold text-white hover:bg-brand-700"
      >
        <Download className="h-3 w-3" />
        <span>Download</span>
      </a>
    </div>
  );
}
