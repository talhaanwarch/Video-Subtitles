import axios from 'axios';
import { env } from '../config/env.js';
import { ProcessingConfigInternal } from '../types/video.js';

export interface ApiUrlResult {
  apiUrl: string;
  config: ProcessingConfigInternal;
}

/**
 * Determines the appropriate API URL based on ASR backend configuration
 * and modifies config accordingly for specific backends
 */
export async function selectApiUrl(config: ProcessingConfigInternal): Promise<ApiUrlResult> {
  let asrBackend = config.asr?.backend;
  let apiUrl = env.PYTHON_API_URL;
  let modifiedConfig = { ...config };

  // If ASR backend is cloud_whisper, try to use preferred URL
  if (asrBackend === 'cloud_whisper') {
    const preferredUrl = env.CLOUD_PYTHON_API_URL;

    try {
      console.log(`🔍 Checking preferred API accessibility for cloud_whisper: ${preferredUrl}/health`);
      await axios.get(`${preferredUrl}/health`, {
        timeout: 5000*60, // 5 minutes
        validateStatus: function (status) {
          return status >= 200 && status < 300;
        }
      });

      apiUrl = preferredUrl;
      console.log(`✅ Using preferred processing API for cloud_whisper: ${apiUrl}`);
    } catch (checkErr) {
      console.warn(`⚠️ Preferred processing API not accessible for cloud_whisper, falling back to groq_whisper`);
      console.warn(`❌ Check error details:`, checkErr instanceof Error ? checkErr.message : String(checkErr));
      if (axios.isAxiosError(checkErr)) {
        console.warn(`❌ Error code: ${checkErr.code}, Status: ${checkErr.response?.status}`);
      }
      
      // Fallback to groq_whisper
      asrBackend = 'groq_whisper';
      modifiedConfig.asr = { ...modifiedConfig.asr, backend: 'groq_whisper' };
      apiUrl = env.PYTHON_API_URL;
    }
  } else {
    // For all other backends, use env.PYTHON_API_URL
    console.log(`📍 Using env.PYTHON_API_URL for ASR backend: ${asrBackend}`);
  }

  // Special handling for groq_whisper - disable audio separation
  if (asrBackend === 'groq_whisper') {
    if (!modifiedConfig.audio) {
      modifiedConfig.audio = {};
    }
    if (!modifiedConfig.audio.separation) {
      modifiedConfig.audio.separation = {};
    }
    modifiedConfig.audio.separation.enabled = false;
    console.log(`🔧 Disabled audio separation for groq_whisper backend`);
  }

  return {
    apiUrl,
    config: modifiedConfig
  };
}
