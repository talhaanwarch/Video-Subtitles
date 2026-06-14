import axios from 'axios';

export interface ResolvedMedia {
  mediaUrl: string;
  fileName: string;
}

const ALLOWED_QUALITIES = ['360', '720', '1080'] as const;
const DEFAULT_QUALITY = '720';

/** Clamp an arbitrary quality input to an allowed Cobalt videoQuality value. */
export function clampQuality(input: unknown): string {
  const value = String(input ?? '');
  return (ALLOWED_QUALITIES as readonly string[]).includes(value) ? value : DEFAULT_QUALITY;
}

/** Map a Cobalt error code to a user-facing message. */
export function mapCobaltError(code: string | undefined): string {
  switch (code) {
    case 'error.api.link.invalid':
    case 'error.api.link.unsupported':
      return 'This link is not supported or is invalid.';
    case 'error.api.content.video.unavailable':
    case 'error.api.content.video.private':
      return 'The video is private or unavailable.';
    case 'error.api.content.video.region':
      return 'The video is not available in this region.';
    case 'error.api.content.video.age':
      return 'The video is age-restricted and cannot be downloaded.';
    case 'error.api.fetch.rate':
      return 'The downloader is rate-limited right now. Try again shortly.';
    default:
      return 'Could not download media from this link.';
  }
}

export class CobaltService {
  private baseUrl: string;

  constructor(baseUrl: string = process.env.COBALT_API_URL || '') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  /** Resolve a link to a direct media URL via the Cobalt API. */
  async resolveMediaUrl(link: string, quality: unknown): Promise<ResolvedMedia> {
    if (!this.baseUrl) {
      throw new Error('Cobalt is not configured (COBALT_API_URL missing).');
    }

    const response = await axios.post(
      `${this.baseUrl}/`,
      { url: link, videoQuality: clampQuality(quality) },
      {
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        timeout: 30000,
        validateStatus: () => true,
      }
    );

    const data = response.data as {
      status?: string;
      url?: string;
      filename?: string;
      error?: { code?: string };
    };

    if (data?.status === 'tunnel' || data?.status === 'redirect') {
      if (!data.url) {
        throw new Error('Could not download media from this link.');
      }
      return { mediaUrl: data.url, fileName: data.filename || 'download.mp4' };
    }

    if (data?.status === 'error') {
      throw new Error(mapCobaltError(data.error?.code));
    }

    // 'picker' (multiple items) or any unexpected status
    throw new Error('This link returned multiple items and is not supported.');
  }
}

export const cobaltService = new CobaltService();
