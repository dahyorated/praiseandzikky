// Thin client for the three memories endpoints. The browser never talks to
// Azure except to PUT the file bytes to a SAS URL we hand it.

import type {
  Memory,
  MemoryListResponse,
  MemoryUploadUrlResponse,
  MemoryViewTokenResponse,
} from '../types';

async function postJson<T>(path: string, payload: unknown): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20000),
  });
  const body = await response.json().catch(() => null);
  if (!body || typeof body.status !== 'string') {
    throw new Error(`Unexpected response from ${path}`);
  }
  return body as T;
}

export function requestUploadUrl(contentType: string, size: number): Promise<MemoryUploadUrlResponse> {
  return postJson<MemoryUploadUrlResponse>('/api/memories/upload-url', { contentType, size });
}

/**
 * PUTs the file bytes straight to Azure, with upload progress. fetch() does
 * not report progress, so XHR earns its keep for this one call.
 */
export function uploadBlob(
  url: string,
  file: File,
  onProgress?: (fraction: number) => void
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('x-ms-blob-type', 'BlockBlob');
    if (file.type) {
      xhr.setRequestHeader('Content-Type', file.type);
    }
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(event.loaded / event.total);
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(1);
        resolve();
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}`));
      }
    };
    xhr.onerror = () => reject(new Error('Upload failed'));
    xhr.onabort = () => reject(new Error('Upload cancelled'));
    xhr.send(file);
  });
}

export function requestViewToken(code: string): Promise<MemoryViewTokenResponse> {
  return postJson<MemoryViewTokenResponse>('/api/memories/view-token', { code });
}

export async function fetchMemories(token: string): Promise<MemoryListResponse> {
  const response = await fetch(`/api/memories/list?token=${encodeURIComponent(token)}`, {
    signal: AbortSignal.timeout(20000),
  });
  const body = await response.json().catch(() => null);
  if (!body || typeof body.status !== 'string') {
    throw new Error('Unexpected response from /api/memories/list');
  }
  return body as MemoryListResponse;
}

export type { Memory };
