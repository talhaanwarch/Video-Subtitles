import { api } from '@/lib/axios';
import type { AnalyticsSummary, ArtifactsPage, LoginResponse, PaginatedVideos, StatusResponse, VideoListResponse } from '@/types/api';

export async function register(name: string, email: string, password: string) {
  const { data } = await api.post<unknown>('/api/auth/register', { name, email, password });
  return data;
}

export async function login(email: string, password: string) {
  const { data } = await api.post<LoginResponse>('/api/auth/login', { email, password });
  return data;
}

export async function getMe() {
  const { data } = await api.get<{ user: { id: string; name: string; email: string; createdAt: string } }>('/api/auth/me');
  return data;
}

export async function logout() {
  await api.post('/api/auth/logout');
}

export async function getAnalyticsSummary() {
  const { data } = await api.get<AnalyticsSummary>('/api/analytics/summary');
  return data;
}

export async function getVideosWithArtifacts(page = 1, limit = 10) {
  const { data } = await api.get<ArtifactsPage>(`/api/video/artifacts?page=${page}&limit=${limit}`);
  return data;
}

export async function getVideoList() {
  const { data } = await api.get<VideoListResponse>(`/api/video/list`);
  return data;
}

export async function getVideoStatus(videoId: string) {
  const { data } = await api.get<StatusResponse>(`/api/video/status/${videoId}`);
  return data;
}

export async function getArtifactUrl(artifactId: string) {
  const { data } = await api.get<{ url: string; expiresAt: string }>(`/api/video/artifact/${artifactId}/url`);
  return data;
}

export type UploadConfig = {
  video?: { input_language?: string };
  audio?: { separation: { enabled: boolean } };
  asr?: { backend?: string; whisper_model?: string };
  llm?: {
    backend?: string;
    model?: string;
    context?: string;
    enhancer: { enabled: boolean };
    translator: { enabled: boolean; target_language?: string };
  };
  subtitles?: {
    enabled: boolean;
    mode: 'burn' | 'soft';
    box_opacity?: number;
    font_name?: string;
    font_size?: number;
  };
};

export async function uploadVideo(
  file: File,
  title: string,
  config: UploadConfig,
  onProgress?: (percent: number) => void
) {
  const form = new FormData();
  form.append('video', file);
  form.append('title', title);
  form.append('config', JSON.stringify(config));
  const { data } = await api.post('/api/video/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (evt) => {
      if (evt.total) {
        const percent = Math.round((evt.loaded / evt.total) * 100);
        onProgress?.(percent);
      }
    },
  });
  return data;
}

export async function uploadAudio(
  file: File,
  title: string,
  config: UploadConfig,
  onProgress?: (percent: number) => void
) {
  const form = new FormData();
  form.append('audio', file);
  form.append('title', title);
  form.append('config', JSON.stringify(config));
  const { data } = await api.post('/api/video/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (evt) => {
      if (evt.total) {
        const percent = Math.round((evt.loaded / evt.total) * 100);
        onProgress?.(percent);
      }
    },
  });
  return data;
}


