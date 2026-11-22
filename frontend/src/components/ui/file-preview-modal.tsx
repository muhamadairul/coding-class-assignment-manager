'use client';

import * as React from 'react';
import {
  X,
  Download,
  FileText,
  FileArchive,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import type { AxiosInstance } from 'axios';
import { Button } from '@/components/ui/button';
import { formatFileSize } from '@/lib/utils';
import type { SubmissionFile } from '@/types';

interface FilePreviewModalProps {
  open: boolean;
  onClose: () => void;
  files: SubmissionFile[];
  initialIndex: number;
  apiClient: AxiosInstance;
  endpointPrefix: 'admin' | 'public';
}

export function FilePreviewModal({
  open,
  onClose,
  files,
  initialIndex,
  apiClient,
  endpointPrefix,
}: FilePreviewModalProps) {
  const [currentIndex, setCurrentIndex] = React.useState(initialIndex);
  const [blobUrl, setBlobUrl] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setCurrentIndex(initialIndex);
    }
  }, [open, initialIndex]);

  const currentFile = files[currentIndex] || null;
  const isPdf =
    currentFile?.mime_type === 'application/pdf' ||
    currentFile?.original_name.toLowerCase().endsWith('.pdf');
  const canInlinePreview = Boolean(currentFile && (currentFile.is_image || isPdf));

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && files.length > 1) {
        setCurrentIndex((i) => (i - 1 + files.length) % files.length);
      }
      if (e.key === 'ArrowRight' && files.length > 1) {
        setCurrentIndex((i) => (i + 1) % files.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, files.length]);

  React.useEffect(() => {
    if (!open || !currentFile || !canInlinePreview) {
      setBlobUrl(null);
      setLoading(false);
      setError(null);
      return;
    }

    let active = true;
    let objectUrl: string | null = null;
    setLoading(true);
    setError(null);
    setBlobUrl(null);

    const url = `/${endpointPrefix}/submissions/${currentFile.submission_id}/files/${currentFile.id}/download`;

    apiClient
      .get(url, {
        params: { inline: 1 },
        responseType: 'blob',
      })
      .then((res) => {
        if (!active) return;
        const mime = currentFile.mime_type || (isPdf ? 'application/pdf' : 'image/png');
        const typedBlob = new Blob([res.data], { type: mime });
        objectUrl = URL.createObjectURL(typedBlob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (active) setError('Gagal memuat pratinjau file.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, currentFile, canInlinePreview, apiClient, endpointPrefix, isPdf]);

  if (!open || !currentFile) return null;

  const handleDownload = async () => {
    const url = `/${endpointPrefix}/submissions/${currentFile.submission_id}/files/${currentFile.id}/download`;
    const res = await apiClient.get(url, { responseType: 'blob' });
    const objectUrl = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = currentFile.original_name;
    a.click();
    URL.revokeObjectURL(objectUrl);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 sm:p-6 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${currentFile.original_name}`}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">
              {currentFile.original_name}
            </p>
            <p className="font-mono text-xs text-slate-500">
              {formatFileSize(currentFile.file_size)}
              {files.length > 1 && ` · File ${currentIndex + 1} dari ${files.length}`}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button size="sm" variant="outline" onClick={handleDownload}>
              <Download className="h-3.5 w-3.5" />
              Unduh
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              aria-label="Tutup preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="relative flex min-h-[320px] flex-1 items-center justify-center overflow-auto bg-slate-100 p-4">
          {files.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setCurrentIndex((i) => (i - 1 + files.length) % files.length)
                }
                className="absolute left-3 top-1/2 z-10 -translate-y-1/2 rounded-full border border-slate-200 bg-white/90 p-2 text-slate-700 shadow-md hover:bg-white cursor-pointer"
                aria-label="File sebelumnya"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentIndex((i) => (i + 1) % files.length)}
                className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full border border-slate-200 bg-white/90 p-2 text-slate-700 shadow-md hover:bg-white cursor-pointer"
                aria-label="File berikutnya"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          {loading ? (
            <div className="flex flex-col items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              Memuat pratinjau...
            </div>
          ) : error ? (
            <div className="text-center text-sm text-rose-600">{error}</div>
          ) : currentFile.is_image && blobUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={blobUrl}
              alt={currentFile.original_name}
              className="max-h-[72vh] max-w-full rounded-lg object-contain shadow-sm"
            />
          ) : isPdf && blobUrl ? (
            <iframe
              src={blobUrl}
              title={currentFile.original_name}
              className="h-[72vh] w-full rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <div className="flex max-w-sm flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100">
                {currentFile.original_name.toLowerCase().endsWith('.zip') ? (
                  <FileArchive className="h-6 w-6 text-amber-600" />
                ) : (
                  <FileText className="h-6 w-6 text-indigo-600" />
                )}
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Pratinjau langsung tidak tersedia
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Format file ini ({currentFile.original_name.split('.').pop()?.toUpperCase()})
                  perlu diunduh untuk dibuka di perangkat Anda.
                </p>
              </div>
              <Button size="sm" onClick={handleDownload}>
                <Download className="h-3.5 w-3.5" />
                Unduh File
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
