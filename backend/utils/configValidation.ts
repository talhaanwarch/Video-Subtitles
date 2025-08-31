import { ProcessingConfig } from '../types/video.js';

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