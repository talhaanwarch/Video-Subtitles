import axios from 'axios';

const COBALT_API_URL = process.env.COBALT_API_URL || 'https://cobalt-api.talhaanwar.com/';

export interface CobaltDownloadResult {
  url: string;
  filename: string;
}

export class CobaltService {
  /**
   * Resolve a video URL via cobalt API, returning a direct download URL.
   * Handles both 'redirect' (direct URL) and 'tunnel' (cobalt proxy) responses.
   */
  async resolveUrl(videoUrl: string): Promise<CobaltDownloadResult> {
    const response = await axios.post(
      COBALT_API_URL,
      { url: videoUrl },
      {
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        timeout: 30000,
      }
    );

    const data = response.data;

    if (data.status === 'error') {
      throw new Error(`Cobalt error: ${data.error?.code || data.error || 'Unknown error'}`);
    }

    if (data.status !== 'redirect' && data.status !== 'tunnel') {
      throw new Error(`Cobalt returned unexpected status: ${data.status}`);
    }

    if (!data.url) {
      throw new Error(`Cobalt returned no URL: ${JSON.stringify(data)}`);
    }

    return {
      url: data.url,
      filename: data.filename || `download_${Date.now()}.mp4`,
    };
  }

  /**
   * Download file from a URL and return as a Buffer with metadata.
   */
  async downloadFile(url: string): Promise<{ buffer: Buffer; contentType: string; contentLength: number }> {
    const response = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: 300000, // 5 min for large files via tunnel
      maxContentLength: 500 * 1024 * 1024, // 500MB max
    });

    return {
      buffer: Buffer.from(response.data),
      contentType: response.headers['content-type'] || 'video/mp4',
      contentLength: response.data.byteLength,
    };
  }
}

export const cobaltService = new CobaltService();
