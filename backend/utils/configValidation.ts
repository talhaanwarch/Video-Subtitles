import { ProcessingConfig } from '../types/video.js';
import { QuotaService } from '../services/quotaService.js';

export class ConfigValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigValidationError';
  }
}

export function validateProcessingConfig(config: ProcessingConfig): void {
  // Validate translator configuration
  if (config.llm?.translator?.enabled && !config.llm.translator.target_language) {
    throw new ConfigValidationError('Target language is required when translator is enabled');
  }

  // Validate ASR backend and model compatibility
  // if (config.asr?.backend === 'local_whisper' && !config.asr.whisper_model) {
  //   throw new ConfigValidationError('Whisper model is required when using local_whisper backend');
  // }

  // Validate LLM backend and API key compatibility
  // if (config.llm?.backend) {
  //   const backend = config.llm.backend;
  //   const apiKeys = config.api || {};
    
  //   if (backend === 'groq' && !apiKeys.groq_api_key) {
  //     throw new ConfigValidationError('GROQ API key is required when using GROQ backend');
  //   }
    
  //   if (backend === 'openai' && !apiKeys.openai_api_key) {
  //     throw new ConfigValidationError('OpenAI API key is required when using OpenAI backend');
  //   }
    
  //   if (backend === 'openrouter' && !apiKeys.openrouter_api_key) {
  //     throw new ConfigValidationError('OpenRouter API key is required when using OpenRouter backend');
  //   }
  // }

  // Validate subtitle configuration
  // if (config.subtitles?.enabled) {
  //   if (config.subtitles.box_opacity !== undefined && 
  //       (config.subtitles.box_opacity < 0 || config.subtitles.box_opacity > 1)) {
  //     throw new ConfigValidationError('Box opacity must be between 0 and 1');
  //   }
    
  //   if (config.subtitles.font_size !== undefined && config.subtitles.font_size <= 0) {
  //     throw new ConfigValidationError('Font size must be greater than 0');
  //   }
  // }
}

export async function validateConfigAgainstTier(
  config: ProcessingConfig,
  userId: string
): Promise<void> {
  const tierFeatures = await QuotaService.getUserTierFeatures(userId);

  if (!tierFeatures) {
    throw new ConfigValidationError('Unable to retrieve user tier features');
  }

  const features = tierFeatures.features;

  // Validate audio separation
  if (config.audio?.separation?.enabled && !features.audio?.separation?.enabled) {
    throw new ConfigValidationError('Audio separation not available for your tier');
  }

  // Validate ASR backend
  if (config.asr?.backend && features.asr?.backends && !features.asr.backends.includes(config.asr.backend)) {
    throw new ConfigValidationError(`ASR backend '${config.asr.backend}' not available for your tier`);
  }

  // Validate LLM backend
  if (config.llm?.backend && features.llm?.backends && !features.llm.backends.includes(config.llm.backend)) {
    throw new ConfigValidationError(`LLM backend '${config.llm.backend}' not available for your tier`);
  }

  // Validate LLM model TODO enable it when we support LLM model config on FE.
  // if (config.llm?.model && features.llm?.models && !features.llm.models.includes(config.llm.model)) {
  //   throw new ConfigValidationError(`LLM model '${config.llm.model}' not available for your tier`);
  // }

  // Validate LLM enhancer
  if (config.llm?.enhancer?.enabled && !features.llm?.enhancer?.enabled) {
    throw new ConfigValidationError('LLM enhancement not available for your tier');
  }

  // Validate LLM translator
  if (config.llm?.translator?.enabled && !features.llm?.translator?.enabled) {
    throw new ConfigValidationError('Translation not available for your tier');
  }

  // Validate target language
  if (config.llm?.translator?.target_language &&
      features.llm?.translator?.target_languages &&
      !features.llm.translator.target_languages.includes(config.llm.translator.target_language)) {
    throw new ConfigValidationError(`Target language '${config.llm.translator.target_language}' not available for your tier`);
  }
}

export function sanitizeConfig(config: any): ProcessingConfig {
      // Parse config if it's a string (from form data), otherwise use as-is
    let parsedConfig: any = {};
    try {
      parsedConfig = typeof config === 'string' ? JSON.parse(config) : config;
    } catch (error) {
      console.error("Failed to parse config JSON:", error);
      console.error("Raw config received:", config);
      // Use empty config as fallback
      parsedConfig = {};
    }

  const processedConfig = parsedConfig as ProcessingConfig;

  // Validate the configuration
  validateProcessingConfig(processedConfig);

  return processedConfig;
}