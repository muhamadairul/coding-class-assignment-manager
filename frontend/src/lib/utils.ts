import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_FILES_COUNT = 10;

export const ALLOWED_EXTENSIONS = [
  'jpg',
  'jpeg',
  'png',
  'webp',
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'zip',
];

export const FILE_ACCEPT_ATTR =
  '.jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip';

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return (
    new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date) + ' WIB'
  );
}

export function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function toDateTimeLocalInput(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function validateClientFile(file: File): string | null {
  const ext = getFileExtension(file.name);
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return `File "${file.name}" memiliki ekstensi .${ext || '?'} yang tidak diizinkan.`;
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `File "${file.name}" melebihi batas maksimal 10 MB.`;
  }
  return null;
}

export function getDeadlineCountdown(
  iso?: string | null,
  nowMs: number = Date.now()
): {
  label: string;
  urgency: 'normal' | 'soon' | 'overdue' | 'none';
} {
  if (!iso) {
    return { label: 'Tanpa batas waktu', urgency: 'none' };
  }
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) {
    return { label: '—', urgency: 'none' };
  }

  const diffMs = target - nowMs;
  if (diffMs <= 0) {
    const pastHours = Math.floor(Math.abs(diffMs) / (1000 * 60 * 60));
    if (pastHours < 24) {
      return { label: `Terlewat ${Math.max(1, pastHours)} jam lalu`, urgency: 'overdue' };
    }
    const pastDays = Math.floor(pastHours / 24);
    return { label: `Terlewat ${pastDays} hari lalu`, urgency: 'overdue' };
  }

  const totalMinutes = Math.floor(diffMs / (1000 * 60));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days >= 2) {
    return {
      label: `Sisa ${days} hari ${hours} jam`,
      urgency: 'normal',
    };
  }
  if (days === 1) {
    return {
      label: `Sisa 1 hari ${hours} jam`,
      urgency: 'soon',
    };
  }
  if (hours >= 1) {
    return {
      label: `Sisa ${hours} jam ${minutes} mnt`,
      urgency: 'soon',
    };
  }
  return {
    label: `Sisa ${Math.max(1, minutes)} menit`,
    urgency: 'soon',
  };
}
