import React, { useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Upload, Settings, Play, AlertCircle, Crown } from 'lucide-react';
import api from '@/lib/api';

// File validation constants
const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/avi', 'video/mov', 'video/mkv', 'video/webm'];
const ALLOWED_AUDIO_TYPES = ['audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/m4a', 'audio/flac', 'audio/aac'];
const ALLOWED_TYPES = [...ALLOWED_VIDEO_TYPES, ...ALLOWED_AUDIO_TYPES];

interface QuotaData {
  tier: string;
  limits: {
    maxVideosPerMonth: number;
    maxDurationPerVideo: number;
    customModel: boolean;
  };
  usage: {
    monthlyVideosUsed: number;
    remainingVideos: number;
  };
}

interface TierFeatures {
  tier: string;
  features: {
    audio?: {
      separation?: {
        enabled: boolean;
      };
    };
    asr?: {
      backends: string[];
      whisper_models: string[];
    };
    llm?: {
      backends: string[];
      models: string[];
      enhancer: {
        enabled: boolean;
      };
      translator: {
        enabled: boolean;
        target_languages?: string[];
      };
    };
  };
}

// Custom file validation
const fileValidation = z.any().refine((files) => files && files.length > 0, 'Media file is required')
  .refine((files) => {
    const file = files[0];
    return file && file.size <= MAX_FILE_SIZE;
  }, `File size must be less than ${MAX_FILE_SIZE / (1024 * 1024)}MB`)
  .refine((files) => {
    const file = files[0];
    const isValid = file && ALLOWED_TYPES.includes(file.type);
    if (!isValid && file) {
      console.error('File upload validation failed:', {
        filename: file.name,
        type: file.type,
        size: file.size,
        allowed: ALLOWED_TYPES
      });
    }
    return isValid;
  }, `File type not supported. Allowed: ${ALLOWED_TYPES.join(', ')}`);

// Full language options from backend configuration - all 50+ languages
const ALL_LANGUAGE_OPTIONS = [
  { value: 'af', label: 'Afrikaans' },
  { value: 'ar', label: 'Arabic (العربية)' },
  { value: 'az', label: 'Azerbaijani (Azərbaycan dili)' },
  { value: 'be', label: 'Belarusian (Беларуская)' },
  { value: 'bg', label: 'Bulgarian (Български)' },
  { value: 'bs', label: 'Bosnian (Bosanski)' },
  { value: 'ca', label: 'Catalan (Català)' },
  { value: 'cs', label: 'Czech (Čeština)' },
  { value: 'cy', label: 'Welsh (Cymraeg)' },
  { value: 'da', label: 'Danish (Dansk)' },
  { value: 'de', label: 'German (Deutsch)' },
  { value: 'el', label: 'Greek (Ελληνικά)' },
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Spanish (Español)' },
  { value: 'et', label: 'Estonian (Eesti)' },
  { value: 'fa', label: 'Persian (فارسی)' },
  { value: 'fi', label: 'Finnish (Suomi)' },
  { value: 'fr', label: 'French (Français)' },
  { value: 'gl', label: 'Galician (Galego)' },
  { value: 'he', label: 'Hebrew (עברית)' },
  { value: 'hi', label: 'Hindi (हिन्दी)' },
  { value: 'hr', label: 'Croatian (Hrvatski)' },
  { value: 'hu', label: 'Hungarian (Magyar)' },
  { value: 'hy', label: 'Armenian (Հայերեն)' },
  { value: 'id', label: 'Indonesian (Bahasa Indonesia)' },
  { value: 'is', label: 'Icelandic (Íslenska)' },
  { value: 'it', label: 'Italian (Italiano)' },
  { value: 'ja', label: 'Japanese (日本語)' },
  { value: 'ka', label: 'Georgian (ქართული)' },
  { value: 'kk', label: 'Kazakh (Қазақша)' },
  { value: 'kn', label: 'Kannada (ಕನ್ನಡ)' },
  { value: 'ko', label: 'Korean (한국어)' },
  { value: 'lt', label: 'Lithuanian (Lietuvių)' },
  { value: 'lv', label: 'Latvian (Latviešu)' },
  { value: 'mk', label: 'Macedonian (Македонски)' },
  { value: 'mr', label: 'Marathi (मराठी)' },
  { value: 'ms', label: 'Malay (Bahasa Melayu)' },
  { value: 'ne', label: 'Nepali (नेपाली)' },
  { value: 'nl', label: 'Dutch (Nederlands)' },
  { value: 'no', label: 'Norwegian (Norsk)' },
  { value: 'pl', label: 'Polish (Polski)' },
  { value: 'pt', label: 'Portuguese (Português)' },
  { value: 'ro', label: 'Romanian (Română)' },
  { value: 'ru', label: 'Russian (Русский)' },
  { value: 'sk', label: 'Slovak (Slovenčina)' },
  { value: 'sl', label: 'Slovenian (Slovenščina)' },
  { value: 'sr', label: 'Serbian (Српски)' },
  { value: 'sv', label: 'Swedish (Svenska)' },
  { value: 'sw', label: 'Swahili (Kiswahili)' },
  { value: 'ta', label: 'Tamil (தமிழ்)' },
  { value: 'th', label: 'Thai (ไทย)' },
  { value: 'tl', label: 'Tagalog (Filipino)' },
  { value: 'tr', label: 'Turkish (Türkçe)' },
  { value: 'uk', label: 'Ukrainian (Українська)' },
  { value: 'ur', label: 'Urdu (اردو)' },
  { value: 'vi', label: 'Vietnamese (Tiếng Việt)' },
  { value: 'zh', label: 'Chinese (中文)' },
];

const uploadSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  media: fileValidation,
  // Language options
  inputLanguage: z.string().min(1, 'Input language is required'),
  // Context
  context: z.string().optional(),
  // Configuration options
  vocalSeparation: z.boolean(),
  asrBackend: z.enum(['local_whisper', 'groq_whisper', 'assemblyai']),
  llmEnhancement: z.boolean(),
  translation: z.boolean(),
  targetLanguage: z.string().optional(),
}).superRefine((data, ctx) => {
  if (data.translation && !data.targetLanguage) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Target language is required when translation is enabled',
      path: ['targetLanguage'],
    });
  }
});

type UploadForm = z.infer<typeof uploadSchema>;

const VideoUploadForm = () => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileDuration, setFileDuration] = useState<number | null>(null);
  const [durationError, setDurationError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  // Fetch user quota
  const { data: quotaData } = useQuery({
    queryKey: ['user-quota'],
    queryFn: async () => {
      const response = await api.get('/api/quota/usage-limits');
      return response.data as QuotaData;
    },
    refetchInterval: 60000, // Refetch every minute
  });

  // Fetch user tier features
  const { data: tierFeatures } = useQuery({
    queryKey: ['user-tier-features'],
    queryFn: async () => {
      const response = await api.get('/api/quota/tier-features');
      return response.data as TierFeatures;
    },
    refetchInterval: 60000, // Refetch every minute
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
    reset,
  } = useForm<UploadForm>({
    resolver: zodResolver(uploadSchema),
    defaultValues: {
      inputLanguage: 'auto',
      vocalSeparation: false,
      asrBackend: 'groq_whisper', // Safe default that works for FREE tier
      llmEnhancement: false,
      translation: false,
    },
  });

  const translationEnabled = watch('translation');

  // Helper functions for tier-based feature checking
  const isFeatureEnabled = (featurePath: string): boolean => {
    if (!tierFeatures?.features) return false;

    const pathParts = featurePath.split('.');
    let current: any = tierFeatures.features;

    for (const part of pathParts) {
      if (current && typeof current === 'object' && part in current) {
        current = current[part];
      } else {
        return false;
      }
    }

    return Boolean(current);
  };

  const getAllowedOptions = (optionType: string): string[] => {
    if (!tierFeatures?.features) return [];

    switch (optionType) {
      case 'asr.backends':
        return tierFeatures.features.asr?.backends || [];
      case 'llm.backends':
        return tierFeatures.features.llm?.backends || [];
      case 'llm.models':
        return tierFeatures.features.llm?.models || [];
      case 'translation.languages':
        return tierFeatures.features.llm?.translator?.target_languages || [];
      default:
        return [];
    }
  };

  const getBackendLabel = (backend: string): string => {
    const labels: Record<string, string> = {
      local_whisper: 'Local Whisper (Default)',
      groq_whisper: 'Groq Whisper (Cloud)',
      assemblyai: 'AssemblyAI (Cloud)',
      groq: 'Groq',
      openai: 'OpenAI',
      openrouter: 'OpenRouter'
    };
    return labels[backend] || backend;
  };

  // Auto-select single ASR backend when tier features are loaded
  const availableAsrBackends = getAllowedOptions('asr.backends');
  const singleAsrBackend = availableAsrBackends.length === 1 ? availableAsrBackends[0] as 'local_whisper' | 'groq_whisper' | 'assemblyai' : null;


  // Check file duration for quota limits
  const checkFileDuration = (file: File) => {
    if (!file.type.startsWith('video/') && !file.type.startsWith('audio/')) {
      return; // Skip for non-media files
    }

    const mediaElement = file.type.startsWith('video/') ? document.createElement('video') : document.createElement('audio');
    mediaElement.preload = 'metadata';

    mediaElement.onloadedmetadata = () => {
      const duration = mediaElement.duration;
      setFileDuration(duration);

      // Check against quota limits
      if (quotaData && duration > quotaData.limits.maxDurationPerVideo) {
        const maxMinutes = Math.floor(quotaData.limits.maxDurationPerVideo / 60);
        const fileMinutes = Math.floor(duration / 60);
        setDurationError(`Video duration (${fileMinutes} min) exceeds ${quotaData.tier} tier limit (${maxMinutes} min). Upgrade your plan to continue.`);
      } else {
        setDurationError(null);
      }
    };

    mediaElement.onerror = () => {
      console.warn('Could not load media metadata for duration check');
      setFileDuration(null);
      setDurationError(null);
    };

    // Load the file
    const url = URL.createObjectURL(file);
    mediaElement.src = url;

    // Clean up the object URL after loading
    mediaElement.onloadeddata = () => {
      URL.revokeObjectURL(url);
    };
  };

  const uploadMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await api.post('/api/video/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / (progressEvent.total || 1)
          );
          setUploadProgress(percentCompleted);
        },
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['videos'] });
      queryClient.invalidateQueries({ queryKey: ['analytics-summary'] });
      reset();
      setUploadProgress(0);
      setIsUploading(false);
      setSelectedFile(null);
    },
    onError: (error: any) => {
      console.error('Upload error:', error);
      setIsUploading(false);
      setUploadProgress(0);
    },
  });

  const onSubmit = async (data: UploadForm) => {
    setIsUploading(true);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append('video', data.media[0]);
    formData.append('title', data.title);
    if (data.description) {
      formData.append('description', data.description);
    }

    // Build configuration object
    const config = {
      video: {
        input_language: data.inputLanguage === 'auto' ? null : data.inputLanguage,
      },
      audio: {
        separation: {
          enabled: data.vocalSeparation,
        },
      },
      asr: {
        backend: data.asrBackend,
        ...(data.asrBackend === 'local_whisper' ? { whisper_model: 'large-v3' } : {}),
      },
      llm: {
        backend: 'openrouter',
        model: 'google/gemini-2.0-flash-001',
        context: data.context || undefined,
        enhancer: {
          enabled: data.llmEnhancement,
        },
        translator: {
          enabled: data.translation,
          target_language: data.translation ? (data.targetLanguage || 'en') : undefined,
        },
      },
      subtitles: {
        enabled: true,
        mode: 'burn',
        box_opacity: 0.8,
        font_name: 'Arial',
        font_size: 30,
      },
    };

    formData.append('config', JSON.stringify(config));

    uploadMutation.mutate(formData);
  };

  return (
    <div className="bg-card border rounded-lg p-6">
      <h2 className="text-xl font-semibold mb-6">Upload New Video</h2>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Basic Information */}
        <div className="space-y-4">
          <div>
            <label htmlFor="title" className="block text-sm font-medium mb-2">
              Media File Title *
            </label>
            <input
              id="title"
              type="text"
              {...register('title')}
              className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
              placeholder="Enter video title"
            />
            {errors.title && (
              <p className="text-destructive text-sm mt-1">{errors.title.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium mb-2">
              Description (Optional)
            </label>
            <textarea
              id="description"
              {...register('description')}
              rows={3}
              className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
              placeholder="Enter video description"
            />
          </div>

          {/* Input Language Selection */}
          <div>
            <label htmlFor="inputLanguage" className="block text-sm font-medium mb-2">
              Input Language
            </label>
            <select
              id="inputLanguage"
              {...register('inputLanguage')}
              className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
            >
              <option value="auto">Auto-detect</option>
              {ALL_LANGUAGE_OPTIONS.map((lang) => (
                <option key={lang.value} value={lang.value}>
                  {lang.label}
                </option>
              ))}
            </select>
            {errors.inputLanguage && (
              <p className="text-destructive text-sm mt-1">{errors.inputLanguage.message}</p>
            )}
          </div>


          {/* Context Field with Tooltip */}
          <div>
            <div className="flex items-center space-x-2 mb-2">
              <label htmlFor="context" className="block text-sm font-medium">
                Additional Context (Optional)
              </label>
              <div className="relative group">
                <button
                  type="button"
                  className="text-muted-foreground hover:text-foreground text-sm"
                  title="Optional: Add background information, key topics, or instructions to refine the summarization (e.g., 'Focus on technical details' or 'This video is about climate change in urban areas'). This helps the AI generate more accurate and tailored summaries."
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </button>
              </div>
            </div>
            <textarea
              id="context"
              {...register('context')}
              rows={4}
              className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
              placeholder="Provide any background or specific instructions for the summarization (optional)."
            />
          </div>

          <div>
            <label htmlFor="media" className="block text-sm font-medium mb-2">
              Media File (Video/Audio) *
            </label>
            <input
              id="media"
              type="file"
              accept="video/*,audio/*"
              {...register('media')}
              onChange={(e) => {
                const file = e.target.files?.[0];
                setSelectedFile(file || null);
                setFileDuration(null);
                setDurationError(null);

                if (file) {
                  checkFileDuration(file);
                }

                // Trigger the register onChange
                register('media').onChange(e);
              }}
              className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
            />
            {errors.media && (
              <p className="text-destructive text-sm mt-1">{String(errors.media?.message || '')}</p>
            )}

            {/* File Preview */}
            {selectedFile && (
              <div className="mt-3 p-3 bg-muted/50 rounded-md border">
                <div className="flex items-center space-x-3">
                  <div className="flex-shrink-0">
                    {selectedFile.type.startsWith('video/') ? (
                      <div className="w-10 h-10 bg-blue-100 rounded-md flex items-center justify-center">
                        <Play className="h-5 w-5 text-blue-600" />
                      </div>
                    ) : (
                      <div className="w-10 h-10 bg-green-100 rounded-md flex items-center justify-center">
                        <svg className="h-5 w-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                        </svg>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • {selectedFile.type}
                      {fileDuration && ` • ${Math.floor(fileDuration / 60)}:${(fileDuration % 60).toFixed(0).padStart(2, '0')} min`}
                    </p>
                  </div>
                  <div className="flex flex-col items-end space-y-1">
                    {selectedFile.size > MAX_FILE_SIZE && (
                      <div className="flex items-center text-destructive">
                        <AlertCircle className="h-4 w-4 mr-1" />
                        <span className="text-xs">Too large</span>
                      </div>
                    )}
                    {durationError && (
                      <div className="flex items-center text-destructive">
                        <AlertCircle className="h-4 w-4 mr-1" />
                        <span className="text-xs">Duration limit</span>
                      </div>
                    )}
                    {quotaData && quotaData.usage.remainingVideos === 0 && (
                      <div className="flex items-center text-destructive">
                        <Crown className="h-4 w-4 mr-1" />
                        <span className="text-xs">Monthly limit</span>
                      </div>
                    )}
                  </div>
                </div>
                {durationError && (
                  <div className="mt-2 p-2 bg-destructive/10 border border-destructive/20 rounded text-xs text-destructive">
                    {durationError}
                  </div>
                )}
                {quotaData && quotaData.usage.remainingVideos === 0 && (
                  <div className="mt-2 p-2 bg-destructive/10 border border-destructive/20 rounded text-xs text-destructive">
                    Monthly video limit reached ({quotaData.limits.maxVideosPerMonth}). Upgrade your plan to continue.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Advanced Settings Toggle */}
        <div className="border-t pt-6">
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center space-x-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <Settings className="h-4 w-4" />
            <span>Advanced Settings</span>
            <span className={`transform transition-transform ${showAdvanced ? 'rotate-180' : ''}`}>
              ▼
            </span>
          </button>
        </div>

        {/* Advanced Settings */}
        {showAdvanced && (
          <div className="space-y-4 border rounded-md p-4 bg-muted/50">
            <div className="flex items-center space-x-3">
              <input
                id="vocalSeparation"
                type="checkbox"
                {...register('vocalSeparation')}
                disabled={!isFeatureEnabled('audio.separation.enabled')}
                className="rounded border-input disabled:opacity-50"
              />
              <label htmlFor="vocalSeparation" className={`text-sm font-medium ${!isFeatureEnabled('audio.separation.enabled') ? 'text-muted-foreground' : ''}`}>
                Enable Vocal Separation
                {!isFeatureEnabled('audio.separation.enabled') && (
                  <span className="text-xs text-muted-foreground ml-2">(Premium feature)</span>
                )}
              </label>
            </div>

            {availableAsrBackends.length > 1 && (
              <div>
                <label htmlFor="asrBackend" className="block text-sm font-medium mb-2">
                  ASR Backend
                </label>
                <select
                  id="asrBackend"
                  {...register('asrBackend')}
                  className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                >
                  {availableAsrBackends.map(backend => (
                    <option key={backend} value={backend}>
                      {getBackendLabel(backend)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {availableAsrBackends.length === 1 && (
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium">
                    ASR Backend
                  </label>
                  <span className="text-xs text-muted-foreground">
                    {getBackendLabel(singleAsrBackend!)} (Auto-selected)
                  </span>
                </div>
                <input
                  type="hidden"
                  {...register('asrBackend')}
                  value={singleAsrBackend!}
                />
              </div>
            )}

            <div className="flex items-center space-x-3">
              <input
                id="llmEnhancement"
                type="checkbox"
                {...register('llmEnhancement')}
                disabled={!isFeatureEnabled('llm.enhancer.enabled')}
                className="rounded border-input disabled:opacity-50"
              />
              <label htmlFor="llmEnhancement" className={`text-sm font-medium ${!isFeatureEnabled('llm.enhancer.enabled') ? 'text-muted-foreground' : ''}`}>
                Enable LLM Enhancement
                {!isFeatureEnabled('llm.enhancer.enabled') && (
                  <span className="text-xs text-muted-foreground ml-2">(Premium feature)</span>
                )}
              </label>
            </div>

            <div className="flex items-center space-x-3">
              <input
                id="translation"
                type="checkbox"
                {...register('translation')}
                disabled={!isFeatureEnabled('llm.translator.enabled')}
                className="rounded border-input disabled:opacity-50"
              />
              <label htmlFor="translation" className={`text-sm font-medium ${!isFeatureEnabled('llm.translator.enabled') ? 'text-muted-foreground' : ''}`}>
                Enable Translation
                {!isFeatureEnabled('llm.translator.enabled') && (
                  <span className="text-xs text-muted-foreground ml-2">(Premium feature)</span>
                )}
              </label>
            </div>

            {translationEnabled && (
              <div>
                <label htmlFor="targetLanguage" className="block text-sm font-medium mb-2">
                  Target Language *
                </label>
                <select
                  id="targetLanguage"
                  {...register('targetLanguage')}
                  className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                >
                  {ALL_LANGUAGE_OPTIONS.map((lang) => (
                    <option key={lang.value} value={lang.value}>
                      {lang.label}
                    </option>
                  ))}
                </select>
                {errors.targetLanguage && (
                  <p className="text-destructive text-sm mt-1">{errors.targetLanguage.message}</p>
                )}
              </div>
            )}
            
          </div>
        )}

        {/* Upload Progress */}
        {isUploading && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Uploading...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="w-full bg-muted rounded-full h-2">
              <div
                className="bg-primary h-2 rounded-full transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              ></div>
            </div>
          </div>
        )}

        {/* Submit Button */}
        <Button
          type="submit"
          className="w-full"
          disabled={
            isUploading ||
            uploadMutation.isPending ||
            !!durationError ||
            (quotaData && quotaData.usage.remainingVideos === 0)
          }
        >
          {isUploading || uploadMutation.isPending ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2"></div>
              Processing...
            </>
          ) : (
            <>
              <Play className="h-4 w-4 mr-2" />
              Upload & Process Video
            </>
          )}
        </Button>

        {/* Error Message */}
        {uploadMutation.isError && (
          <div className="bg-destructive/10 border border-destructive/20 text-destructive px-4 py-3 rounded-md">
            Upload failed. Please try again.
          </div>
        )}

        {/* Success Message */}
        {uploadMutation.isSuccess && (
          <div className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-md">
            Video uploaded successfully! Processing will begin shortly and can be monitored in the Processing History section.
          </div>
        )}
      </form>
    </div>
  );
};

export default VideoUploadForm;