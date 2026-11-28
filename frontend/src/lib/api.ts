import axios, { AxiosError } from 'axios';

// All requests route through Next.js BFF (/api/proxy) so HttpOnly cookies are attached server-side
export const adminApi = axios.create({
  baseURL: '/api/proxy',
  headers: {
    Accept: 'application/json',
  },
  withCredentials: true,
});

export const publicApi = axios.create({
  baseURL: '/api/proxy',
  headers: {
    Accept: 'application/json',
  },
  withCredentials: true,
});

export const bffApi = axios.create({
  baseURL: '/api',
  headers: {
    Accept: 'application/json',
  },
  withCredentials: true,
});

export async function downloadAdminFile(
  path: string,
  fallbackFilename: string,
  params?: Record<string, string | number | undefined>
): Promise<void> {
  const res = await adminApi.get(path, {
    params,
    responseType: 'blob',
  });

  let filename = fallbackFilename;
  const disposition = res.headers['content-disposition'];
  if (typeof disposition === 'string') {
    const match = disposition.match(/filename="?([^"]+)"?/i);
    if (match?.[1]) {
      filename = match[1];
    }
  }

  const blobUrl = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(blobUrl);
}

export function extractApiError(
  error: unknown,
  fallback = 'Terjadi kesalahan. Silakan coba lagi.'
): string {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{
      message?: string;
      errors?: Record<string, string[]>;
    }>;
    const data = axiosErr.response?.data;
    if (data?.errors) {
      const firstKey = Object.keys(data.errors)[0];
      if (firstKey && data.errors[firstKey]?.[0]) {
        return data.errors[firstKey][0];
      }
    }
    if (data?.message) {
      return data.message;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
