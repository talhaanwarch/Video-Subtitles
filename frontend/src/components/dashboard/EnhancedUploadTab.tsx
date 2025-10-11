import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { 
  Upload, 
  Play, 
  AlertCircle, 
  Crown, 
  FileVideo,
  Mic,
  Zap,
  CheckCircle,
  Clock,
  FileText,
  Info
} from 'lucide-react';
import api from '@/lib/api';
import { SUPPORTED_LANGUAGES } from '@/constants/languages';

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

interface AvailableOptions {
  asrBackends: string[];
  llmModels: string[];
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
    return isValid;
  }, `File type not supported. Allowed: ${ALLOWED_TYPES.join(', ')}`);

// Dynamic schema generator
const createUploadSchema = (availableOptions: AvailableOptions) => {
  return z.object({
    title: z.string().min(1, 'Title is required'),
    description: z.string().optional(),
    media: fileValidation,
    inputLanguage: z.string().min(1, 'Input language is required'),
    context: z.string().optional(),
    vocalSeparation: z.boolean(),
    asrBackend: z.enum(availableOptions.asrBackends as [string, ...string[]]),
    llmModel: z.enum(availableOptions.llmModels as [string, ...string[]]),
    llmEnhancement: z.boolean(),
    translation: z.boolean(),
    targetLanguage: z.string().optional(),
    subtitleOnly: z.boolean(),
  }).superRefine((data, ctx) => {
    if (data.translation && !data.targetLanguage) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Target language is required when translation is enabled',
        path: ['targetLanguage'],
      });
    }
  });
};

type UploadForm = z.infer<ReturnType<typeof createUploadSchema>>;

const EnhancedUploadTab = () => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileDuration, setFileDuration] = useState<number | null>(null);
  const [durationError, setDurationError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [availableOptions, setAvailableOptions] = useState<AvailableOptions>({
    asrBackends: [],
    llmModels: []
  });
  const queryClient = useQueryClient();


  // Fetch user quota
  const { data: quotaData } = useQuery({
    queryKey: ['user-quota'],
    queryFn: async () => {
      const response = await api.get('/api/quota/usage-limits');
      return response.data as QuotaData;
    },
    refetchInterval: 60000,
  });

  // Fetch user tier features
  const { data: tierFeatures } = useQuery({
    queryKey: ['user-tier-features'],
    queryFn: async () => {
      const response = await api.get('/api/quota/tier-features');
      return response.data as TierFeatures;
    },
    refetchInterval: 60000,
  });

  // Create dynamic schema based on available options
  const uploadSchema = React.useMemo(() => createUploadSchema(availableOptions), [availableOptions]);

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
      asrBackend: availableOptions.asrBackends[0] || 'groq_whisper',
      llmModel: availableOptions.llmModels[0] || 'x-ai/grok-4-fast',
      llmEnhancement: false,
      translation: false,
      subtitleOnly: false,
    },
  });

  // Update available options when tier features are loaded
  React.useEffect(() => {
    if (tierFeatures?.features) {
      const newOptions: AvailableOptions = {
        asrBackends: tierFeatures.features.asr?.backends || ['groq_whisper'],
        llmModels: tierFeatures.features.llm?.models || ['google/gemini-2.5-flash-lite']
      };
      setAvailableOptions(newOptions);

      // Reset form with new default values when options change
      reset({
        inputLanguage: 'auto',
        vocalSeparation: false,
        asrBackend: newOptions.asrBackends[0] || 'groq_whisper',
        llmModel: newOptions.llmModels[0] || 'google/gemini-2.5-flash-lite',
        llmEnhancement: false,
        translation: false,
        subtitleOnly: false,
      });
    }
  }, [tierFeatures, reset]);

  const translationEnabled = watch('translation');
  const llmEnhancementEnabled = watch('llmEnhancement');

  // Helper functions for tier-based feature checking
  const isFeatureEnabled = (featurePath: string): boolean => {
    if (!tierFeatures?.features) return false;
    const pathParts = featurePath.split('.');
    let current: unknown = tierFeatures.features;
    for (const part of pathParts) {
      if (current && typeof current === 'object' && current !== null && part in current) {
        current = (current as Record<string, unknown>)[part];
      } else {
        return false;
      }
    }
    return Boolean(current);
  };

  // Check file duration for quota limits
  const checkFileDuration = (file: File) => {
    if (!file.type.startsWith('video/') && !file.type.startsWith('audio/')) {
      return;
    }

    const mediaElement = file.type.startsWith('video/') ? document.createElement('video') : document.createElement('audio');
    mediaElement.preload = 'metadata';

    mediaElement.onloadedmetadata = () => {
      const duration = mediaElement.duration;
      setFileDuration(duration);
      if (quotaData && duration > quotaData.limits.maxDurationPerVideo) {
        const maxMinutes = Math.floor(quotaData.limits.maxDurationPerVideo / 60);
        const fileMinutes = Math.floor(duration / 60);
        setDurationError(`Duration (${fileMinutes} min) exceeds ${quotaData.tier} tier limit (${maxMinutes} min).`);
      } else {
        setDurationError(null);
      }
    };

    mediaElement.onerror = () => {
      setFileDuration(null);
      setDurationError(null);
    };

    const url = URL.createObjectURL(file);
    mediaElement.src = url;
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
    onError: (error: Error) => {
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
        ...(data.asrBackend === 'local_whisper' ? { whisper_model: 'turbo' } : {}),
      },
      llm: {
        backend: 'openrouter',
        model: data.llmModel,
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
        enabled: !data.subtitleOnly, // If subtitleOnly is true, disable subtitle burning
        mode: 'burn',
        box_opacity: 0.8,
        font_name: 'Arial',
        font_size: 30,
      },
    };

    formData.append('config', JSON.stringify(config));
    uploadMutation.mutate(formData);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      setSelectedFile(file);
      checkFileDuration(file);
    }
  };

  return (
    <div
      className="space-y-8"
    >
      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="metric-card">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-gradient-to-br from-electric-amethyst to-cyber-teal rounded-xl flex items-center justify-center">
              <FileVideo className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-off-white/70">Monthly Usage</p>
              <p className="text-2xl font-bold text-gradient">
                {quotaData?.usage.monthlyVideosUsed || 0} / {quotaData?.limits.maxVideosPerMonth === 999999 ? '∞' : quotaData?.limits.maxVideosPerMonth}
              </p>
            </div>
          </div>
        </div>
        
        <div className="metric-card">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-gradient-to-br from-cyber-teal to-electric-amethyst rounded-xl flex items-center justify-center">
              <Clock className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-off-white/70">Max Duration</p>
              <p className="text-2xl font-bold text-gradient">
                {Math.floor((quotaData?.limits.maxDurationPerVideo || 0) / 60)} min
              </p>
            </div>
          </div>
        </div>
        
        <div className="metric-card">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-gradient-to-br from-electric-amethyst to-cyber-teal rounded-xl flex items-center justify-center">
              <Crown className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-off-white/70">Current Plan</p>
              <p className="text-2xl font-bold text-gradient">{quotaData?.tier || 'Free'}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Upload Form */}
      <div className="dashboard-card">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-glow-amethyst">Upload New Media</h2>
          <div className="flex items-center space-x-2 text-sm text-off-white/70">
            <Zap className="h-4 w-4" />
            <span>AI-Powered Processing</span>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Drag & Drop Area */}
          <div
            className={`relative border-2 border-dashed rounded-2xl p-8 text-center transition-all duration-300 ${
              isDragging 
                ? 'border-electric-amethyst bg-electric-amethyst/10' 
                : 'border-electric-amethyst/30 hover:border-electric-amethyst/60'
            }`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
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
                register('media').onChange(e);
              }}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            
            <div className="space-y-4">
              <div className="w-16 h-16 bg-gradient-to-br from-electric-amethyst to-cyber-teal rounded-2xl flex items-center justify-center mx-auto animate-float">
                <Upload className="h-8 w-8 text-white" />
              </div>
              <div>
                <p className="text-lg font-medium text-off-white">
                  {selectedFile ? selectedFile.name : 'Drop your media file here or click to browse'}
                </p>
                <p className="text-sm text-off-white/70">
                  Supports MP4, AVI, MOV, MKV, WebM, MP3, WAV, M4A, FLAC, AAC (Max 100MB)
                </p>
              </div>
            </div>
          </div>

          {errors.media && (
            <p className="text-destructive text-sm mt-1">{String(errors.media?.message || '')}</p>
          )}

          {/* File Preview */}
          {selectedFile && (
            <div className="dashboard-card animate-scale-in">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 bg-gradient-to-br from-electric-amethyst to-cyber-teal rounded-xl flex items-center justify-center">
                  {selectedFile.type.startsWith('video/') ? (
                    <Play className="h-6 w-6 text-white" />
                  ) : (
                    <Mic className="h-6 w-6 text-white" />
                  )}
                </div>
                <div className="flex-1">
                  <p className="font-medium text-off-white truncate">{selectedFile.name}</p>
                  <p className="text-sm text-off-white/70">
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • {selectedFile.type}
                    {fileDuration && ` • ${Math.floor(fileDuration / 60)}:${(fileDuration % 60).toFixed(0).padStart(2, '0')}`}
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  {selectedFile.size > MAX_FILE_SIZE && (
                    <div className="flex items-center text-destructive">
                      <AlertCircle className="h-4 w-4" />
                    </div>
                  )}
                  {durationError && (
                    <div className="flex items-center text-destructive">
                      <AlertCircle className="h-4 w-4" />
                    </div>
                  )}
                  {quotaData && quotaData.usage.remainingVideos === 0 && (
                    <div className="flex items-center text-destructive">
                      <Crown className="h-4 w-4" />
                    </div>
                  )}
                </div>
              </div>
              
              {durationError && (
                <div className="mt-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-sm text-destructive">
                  {durationError}
                </div>
              )}
            </div>
          )}

          {/* Basic Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="title" className="block text-sm font-medium mb-2 text-off-white">
                Media Title *
              </label>
              <input
                id="title"
                type="text"
                {...register('title')}
                className="w-full px-4 py-3 bg-glassmorphism border border-electric-amethyst/20 rounded-xl focus:outline-none focus:ring-2 focus:ring-electric-amethyst/50 focus:border-transparent text-off-white placeholder-off-white/50"
                placeholder="Enter media title"
              />
              {errors.title && (
                <p className="text-destructive text-sm mt-1">{errors.title.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="inputLanguage" className="block text-sm font-medium mb-2 text-off-white">
                Input Language
              </label>
              <select
                id="inputLanguage"
                {...register('inputLanguage')}
                className="w-full px-4 py-3 bg-glassmorphism border border-electric-amethyst/20 rounded-xl focus:outline-none focus:ring-2 focus:ring-electric-amethyst/50 focus:border-transparent text-off-white"
              >
                <option value="auto">Auto-detect</option>
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.value} value={lang.value}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium mb-2 text-off-white">
              Description (Optional)
            </label>
            <textarea
              id="description"
              {...register('description')}
              rows={3}
              className="w-full px-4 py-3 bg-glassmorphism border border-electric-amethyst/20 rounded-xl focus:outline-none focus:ring-2 focus:ring-electric-amethyst/50 focus:border-transparent text-off-white placeholder-off-white/50"
              placeholder="Enter media description"
            />
          </div>

          {/* Advanced Settings */}
          <div className="space-y-4 dashboard-card animate-scale-in">
            {/* ASR Backend Selection */}
            {availableOptions.asrBackends.length > 1 && (
              <div>
                <label htmlFor="asrBackend" className="block text-sm font-medium mb-2 text-off-white">
                  ASR Backend
                </label>
                <select
                  id="asrBackend"
                  {...register('asrBackend')}
                  className="w-full px-4 py-3 bg-glassmorphism border border-electric-amethyst/20 rounded-xl focus:outline-none focus:ring-2 focus:ring-electric-amethyst/50 focus:border-transparent text-off-white"
                >
                  {availableOptions.asrBackends.map((backend) => (
                    <option key={backend} value={backend}>
                      {backend.replace('_', ' ').toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* LLM Model Selection */}
            {availableOptions.llmModels.length > 1 && (
              <div>
                <label htmlFor="llmModel" className="block text-sm font-medium mb-2 text-off-white">
                  LLM Model
                </label>
                <select
                  id="llmModel"
                  {...register('llmModel')}
                  className="w-full px-4 py-3 bg-glassmorphism border border-electric-amethyst/20 rounded-xl focus:outline-none focus:ring-2 focus:ring-electric-amethyst/50 focus:border-transparent text-off-white"
                >
                  {availableOptions.llmModels.map((model) => (
                    <option key={model} value={model}>
                      {model}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center space-x-3">
                <input
                  id="vocalSeparation"
                  type="checkbox"
                  {...register('vocalSeparation')}
                  disabled={!isFeatureEnabled('audio.separation.enabled')}
                  className="rounded border-electric-amethyst/30 disabled:opacity-50"
                />
                <label htmlFor="vocalSeparation" className={`text-sm font-medium ${!isFeatureEnabled('audio.separation.enabled') ? 'text-off-white/50' : 'text-off-white'}`}>
                  Vocal Separation
                  {!isFeatureEnabled('audio.separation.enabled') && (
                    <span className="text-xs text-off-white/50 ml-2">(Premium)</span>
                  )}
                </label>
              </div>

              <div className="flex items-center space-x-3">
                <input
                  id="llmEnhancement"
                  type="checkbox"
                  {...register('llmEnhancement')}
                  disabled={tierFeatures ? (!isFeatureEnabled('llm.enhancer.enabled') || translationEnabled) : translationEnabled}
                  className="rounded border-electric-amethyst/30 disabled:opacity-50"
                  onChange={(e) => {
                    if (e.target.checked && translationEnabled) {
                      setValue('translation', false);
                    }
                    register('llmEnhancement').onChange(e);
                  }}
                />
                <label htmlFor="llmEnhancement" className={`text-sm font-medium ${
                  tierFeatures ?
                    (!isFeatureEnabled('llm.enhancer.enabled') || translationEnabled ? 'text-off-white/50' : 'text-off-white') :
                    (translationEnabled ? 'text-off-white/50' : 'text-off-white')
                }`}>
                  LLM Enhancement
                  {tierFeatures && !isFeatureEnabled('llm.enhancer.enabled') && (
                    <span className="text-xs text-off-white/50 ml-2">(Premium)</span>
                  )}
                  {translationEnabled && (
                    <span className="text-xs text-off-white/50 ml-2">(Disabled when Translation is active)</span>
                  )}
                </label>
              </div>

              <div className="flex items-center space-x-3">
                <input
                  id="translation"
                  type="checkbox"
                  {...register('translation')}
                  disabled={tierFeatures ? (!isFeatureEnabled('llm.translator.enabled') || llmEnhancementEnabled) : llmEnhancementEnabled}
                  className="rounded border-electric-amethyst/30 disabled:opacity-50"
                  onChange={(e) => {
                    if (e.target.checked && llmEnhancementEnabled) {
                      setValue('llmEnhancement', false);
                    }
                    register('translation').onChange(e);
                  }}
                />
                <label htmlFor="translation" className={`text-sm font-medium ${
                  tierFeatures ?
                    (!isFeatureEnabled('llm.translator.enabled') || llmEnhancementEnabled ? 'text-off-white/50' : 'text-off-white') :
                    (llmEnhancementEnabled ? 'text-off-white/50' : 'text-off-white')
                }`}>
                  Translation
                  {tierFeatures && !isFeatureEnabled('llm.translator.enabled') && (
                    <span className="text-xs text-off-white/50 ml-2">(Premium)</span>
                  )}
                  {llmEnhancementEnabled && (
                    <span className="text-xs text-off-white/50 ml-2">(Disabled when LLM Enhancement is active)</span>
                  )}
                </label>
              </div>

              <div className="flex items-center space-x-3">
                <input
                  id="subtitleOnly"
                  type="checkbox"
                  {...register('subtitleOnly')}
                  className="rounded border-electric-amethyst/30"
                />
                <label htmlFor="subtitleOnly" className="flex items-center text-sm font-medium text-off-white">
                  <FileText className="h-4 w-4 mr-2" />
                  Generate Subtitle File Only
                  <div className="group relative ml-2">
                    <Info className="h-4 w-4 text-off-white/50 cursor-help" />
                    <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-popover text-popover-foreground text-xs rounded-md shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10">
                      No video generation, quick and fast subtitle extraction
                    </div>
                  </div>
                </label>
              </div>
            </div>

            {translationEnabled && (
              <div className="mt-4">
                <label htmlFor="targetLanguage" className="block text-sm font-medium mb-2 text-off-white">
                  Target Language *
                </label>
                <select
                  id="targetLanguage"
                  {...register('targetLanguage')}
                  className="w-full px-4 py-3 bg-glassmorphism border border-electric-amethyst/20 rounded-xl focus:outline-none focus:ring-2 focus:ring-electric-amethyst/50 focus:border-transparent text-off-white"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.value} value={lang.value}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Upload Progress */}
          {isUploading && (
            <div className="space-y-2 dashboard-card">
              <div className="flex justify-between text-sm">
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full bg-glassmorphism rounded-full h-3">
                <div
                  className="bg-gradient-to-r from-electric-amethyst to-cyber-teal h-3 rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                ></div>
              </div>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            className="w-full py-4 bg-gradient-to-r from-electric-amethyst to-cyber-teal text-white font-semibold rounded-xl hover-lift hover-glow disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300"
            disabled={
              isUploading ||
              uploadMutation.isPending ||
              !!durationError ||
              (quotaData && quotaData.usage.remainingVideos === 0)
            }
          >
            {isUploading || uploadMutation.isPending ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-current mr-2 inline-block"></div>
              </>
            ) : (
              <>
                <Upload className="h-5 w-5 mr-2 inline-block" />
                Upload & Process Media
              </>
            )}
          </button>

          {/* Messages */}
          {uploadMutation.isError && (
            <div className="dashboard-card border-destructive/30 bg-destructive/10">
              <div className="flex items-center space-x-2 text-destructive">
                <AlertCircle className="h-5 w-5" />
                <span>Upload failed. Please try again.</span>
              </div>
            </div>
          )}

          {uploadMutation.isSuccess && (
            <div className="dashboard-card border-green-500/30 bg-green-500/10">
              <div className="flex items-center space-x-2 text-green-300">
                <CheckCircle className="h-5 w-5" />
                <span>Media uploaded successfully! You can track progress in the History tab.</span>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};

export default EnhancedUploadTab;