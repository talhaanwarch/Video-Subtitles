import React, { useState, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import {
  Upload,
  Play,
  Link as LinkIcon,
  AlertCircle,
  Crown,
  FileVideo,
  Mic,
  Zap,
  CheckCircle,
  Clock
} from 'lucide-react';
import api from '@/lib/api';
import { importFromUrl } from '../../lib/api';
import { SUPPORTED_LANGUAGES } from '@/constants/languages';
import SubtitleOptions from './SubtitleOptions';
import EnhancementOptions from './EnhancementOptions';

// File validation constants - defaults (will be overridden by quota data)
const DEFAULT_MAX_VIDEO_SIZE = 250 * 1024 * 1024; // 250MB
const DEFAULT_MAX_AUDIO_SIZE = 100 * 1024 * 1024; // 100MB
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/avi', 'video/mov', 'video/mkv', 'video/webm'];
const ALLOWED_AUDIO_TYPES = ['audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/m4a', 'audio/flac', 'audio/aac'];
const ALLOWED_TYPES = [...ALLOWED_VIDEO_TYPES, ...ALLOWED_AUDIO_TYPES];

interface QuotaData {
  tier: string;
  limits: {
    maxVideosPerMonth: number;
    maxDurationPerVideo: number;
    maxVideoSize: number;
    maxAudioSize: number;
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

// Helper function to get max file size based on file type and quota
const getMaxFileSize = (fileType: string, quotaData: QuotaData | undefined): number => {
  if (!quotaData) {
    // Fallback to defaults if quota data not loaded
    return fileType.startsWith('video/') ? DEFAULT_MAX_VIDEO_SIZE : DEFAULT_MAX_AUDIO_SIZE;
  }
  return fileType.startsWith('video/') ? quotaData.limits.maxVideoSize : quotaData.limits.maxAudioSize;
};

// Custom file validation - needs to be created dynamically based on quota data
const createFileValidation = (quotaData: QuotaData | undefined) => {
  const maxVideoSizeMB = quotaData ? Math.floor(quotaData.limits.maxVideoSize / (1024 * 1024)) : Math.floor(DEFAULT_MAX_VIDEO_SIZE / (1024 * 1024));
  const maxAudioSizeMB = quotaData ? Math.floor(quotaData.limits.maxAudioSize / (1024 * 1024)) : Math.floor(DEFAULT_MAX_AUDIO_SIZE / (1024 * 1024));
  
  return z.any()
    .refine((files: FileList | File[]) => files && files.length > 0, 'Media file is required')
    .refine((files: FileList | File[]) => {
      const file = files[0];
      if (!file) return false;
      const maxSize = getMaxFileSize(file.type, quotaData);
      return file.size <= maxSize;
    }, `File size must be less than ${maxVideoSizeMB}MB for video or ${maxAudioSizeMB}MB for audio`)
    .refine((files: FileList | File[]) => {
      const file = files[0];
      const isValid = file && ALLOWED_TYPES.includes(file.type);
      return isValid;
    }, `File type not supported. Allowed: ${ALLOWED_TYPES.join(', ')}`);
};

// Dynamic schema generator
const createUploadSchema = (availableOptions: AvailableOptions, quotaData?: QuotaData) => {
  return z.object({
    title: z.string().min(1, 'Title is required'),
    description: z.string().optional(),
    media: createFileValidation(quotaData),
    inputLanguage: z.string().min(1, 'Input language is required'),
    context: z.string().optional(),
    vocalSeparation: z.boolean(),
    asrBackend: z.enum(availableOptions.asrBackends as [string, ...string[]]),
    llmModel: z.enum(availableOptions.llmModels as [string, ...string[]]),
    llmEnhancement: z.boolean(),
    translation: z.boolean(),
    targetLanguage: z.string().optional(),
    subtitleMode: z.enum(['export', 'soft', 'burn']),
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

// Helper function to calculate font size from video dimensions
const calculateFontSizeFromDimensions = (width: number, height: number): number => {
  // Formula: Based on width primarily, with height as secondary factor
  // Larger width = larger font size, smaller width = smaller font size
  // Uses weighted average: 70% width, 30% height to consider both dimensions
  const fontSize = Math.max(16, Math.min(72, Math.floor((width * 0.7 + height * 0.3) / 35)));
  console.log('fontSize', fontSize, 'width', width, 'height', height);
  return fontSize;
};

// Helper function to get subtitle configuration based on selected mode
const getSubtitleConfig = (subtitleMode: string, fontSize: number) => {
  switch (subtitleMode) {
    case 'export':
      return {
        enabled: false
      };
    case 'soft':
      return {
        enabled: true,
        mode: 'soft' as const,
        box_opacity: 0.8,
        font_name: 'Arial',
        font_size: 16,
      };
    case 'burn':
    default:
      return {
        enabled: true,
        mode: 'burn' as const,
        box_opacity: 0.8,
        font_name: 'Arial',
        font_size: fontSize,
      };
  }
};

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
  const [fontSize, setFontSize] = useState<number>(30); // Default font size
  const [fontSizeManuallyChanged, setFontSizeManuallyChanged] = useState(false);
  const [inputMode, setInputMode] = useState<'file' | 'link'>('file');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkQuality, setLinkQuality] = useState<'360' | '720' | '1080'>('720');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkSuccess, setLinkSuccess] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);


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

  // Create dynamic schema based on available options and quota data
  const uploadSchema = React.useMemo(() => createUploadSchema(availableOptions, quotaData), [availableOptions, quotaData]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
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
      subtitleMode: 'burn',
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
        subtitleMode: 'burn',
      });
    }
  }, [tierFeatures, reset]);

  const translationEnabled = watch('translation');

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

  // Check file duration for quota limits and extract video dimensions
  const checkFileDuration = (file: File) => {
    if (!file.type.startsWith('video/') && !file.type.startsWith('audio/')) {
      return;
    }

    const mediaElement = file.type.startsWith('video/') ? document.createElement('video') : document.createElement('audio');
    mediaElement.preload = 'metadata';

    mediaElement.onloadedmetadata = () => {
      const duration = mediaElement.duration;
      setFileDuration(duration);
      
      // Extract video dimensions if it's a video file
      if (file.type.startsWith('video/') && mediaElement instanceof HTMLVideoElement) {
        const width = mediaElement.videoWidth;
        const height = mediaElement.videoHeight;
        
        if (width > 0 && height > 0) {
          // Calculate font size from dimensions if user hasn't manually changed it
          if (!fontSizeManuallyChanged) {
            const calculatedFontSize = calculateFontSizeFromDimensions(width, height);
            setFontSize(calculatedFontSize);
          }
        }
      } else {
        // Audio file - use default font size if not manually changed
        if (!fontSizeManuallyChanged) {
          setFontSize(30); // Default for audio files
        }
      }
      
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
      setFontSizeManuallyChanged(false);
      setFontSize(30); // Reset to default
    },
    onError: (error: Error) => {
      console.error('Upload error:', error);
      setIsUploading(false);
      setUploadProgress(0);
    },
  });

  const chunkedUploadMutation = useMutation({
    mutationFn: async (options: {
      file: File;
      fileName: string;
      fileSize: number;
      mimeType: string;
      title: string;
      description?: string;
      config: any;
    }) => {
      const { uploadFileInChunks } = await import('../../lib/chunkUploader');
      return uploadFileInChunks({
        ...options,
        onProgress: (progress) => {
          setUploadProgress(progress);
        },
        onChunkProgress: (uploadedChunks, totalChunks) => {
          // Optional: could show more detailed progress
          console.log(`Uploaded ${uploadedChunks}/${totalChunks} chunks`);
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['videos'] });
      queryClient.invalidateQueries({ queryKey: ['analytics-summary'] });
      reset();
      setUploadProgress(0);
      setIsUploading(false);
      setSelectedFile(null);
      setFontSizeManuallyChanged(false);
      setFontSize(30); // Reset to default
    },
    onError: (error: Error) => {
      console.error('Chunked upload error:', error);
      setIsUploading(false);
      setUploadProgress(0);
    },
  });

  const buildProcessingConfig = (data: UploadForm) => ({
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
    subtitles: getSubtitleConfig(data.subtitleMode, fontSize),
  });

  const onSubmit = async (data: UploadForm) => {
    if (inputMode === 'link') {
      await handleLinkSubmit(data);
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    const file = data.media[0];
    const fileSize = file.size;
    const { requiresChunkedUpload } = await import('../../lib/chunkUploader');

    const config = buildProcessingConfig(data);

    // Use chunked upload for files >= 100MB
    if (requiresChunkedUpload(fileSize)) {
      chunkedUploadMutation.mutate({
        file,
        fileName: file.name,
        fileSize,
        mimeType: file.type,
        title: data.title,
        description: data.description,
        config,
      });
    } else {
      // Use regular upload for smaller files
      const formData = new FormData();
      formData.append('video', file);
      formData.append('title', data.title);
      if (data.description) {
        formData.append('description', data.description);
      }
      formData.append('config', JSON.stringify(config));
      uploadMutation.mutate(formData);
    }
  };

  const handleLinkSubmit = async (data: UploadForm) => {
    setLinkError(null);
    setLinkSuccess(null);
    try {
      new URL(linkUrl);
      if (!linkUrl.startsWith('http://') && !linkUrl.startsWith('https://')) {
        setLinkError('Please enter a valid http or https URL.');
        return;
      }
    } catch {
      setLinkError('Please enter a valid URL.');
      return;
    }

    setIsUploading(true);
    try {
      await importFromUrl({
        url: linkUrl,
        title: data.title || 'Imported video',
        description: data.description,
        videoQuality: linkQuality,
        config: buildProcessingConfig(data),
      });
      queryClient.invalidateQueries({ queryKey: ['videos'] });
      queryClient.invalidateQueries({ queryKey: ['analytics-summary'] });
      setLinkUrl('');
      setLinkSuccess('Import started — track its progress in the History tab.');
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      setLinkError(err?.response?.data?.message || 'Failed to import from URL. Please try again.');
    } finally {
      setIsUploading(false);
    }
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
      setFontSizeManuallyChanged(false); // Reset manual change flag on new file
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
          <h2 className="text-2xl font-bold text-glow-amethyst">Add Media</h2>
          <div className="flex items-center space-x-2 text-sm text-off-white/70">
            <Zap className="h-4 w-4" />
            <span>AI-Powered Processing</span>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Input Mode Toggle */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-glassmorphism border border-electric-amethyst/20">
            <button
              type="button"
              onClick={() => setInputMode('file')}
              className={`py-2 px-4 text-sm font-medium rounded-lg transition-all duration-200 flex items-center space-x-2 ${
                inputMode === 'file'
                  ? 'bg-gradient-to-r from-electric-amethyst to-cyber-teal text-white shadow-md'
                  : 'text-off-white/60 hover:text-off-white'
              }`}
            >
              <Upload className="h-4 w-4" />
              <span>Upload File</span>
            </button>
            <button
              type="button"
              onClick={() => setInputMode('link')}
              className={`py-2 px-4 text-sm font-medium rounded-lg transition-all duration-200 flex items-center space-x-2 ${
                inputMode === 'link'
                  ? 'bg-gradient-to-r from-electric-amethyst to-cyber-teal text-white shadow-md'
                  : 'text-off-white/60 hover:text-off-white'
              }`}
            >
              <LinkIcon className="h-4 w-4" />
              <span>From URL</span>
            </button>
          </div>

          {/* Drag & Drop Area */}
          {inputMode === 'file' && (
            <>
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
                  {...(() => {
                    const registration = register('media', {
                      onChange: (e) => {
                        const file = e.target.files?.[0];
                        setSelectedFile(file || null);
                        setFileDuration(null);
                        setDurationError(null);
                        setFontSizeManuallyChanged(false); // Reset manual change flag on new file
                        if (file) {
                          checkFileDuration(file);
                        }
                      }
                    });
                    return {
                      ...registration,
                      ref: (e: HTMLInputElement | null) => {
                        fileInputRef.current = e;
                        if (typeof registration.ref === 'function') {
                          registration.ref(e);
                        } else if (registration.ref && 'current' in registration.ref) {
                          const refObject = registration.ref as React.MutableRefObject<HTMLInputElement | null>;
                          refObject.current = e;
                        }
                      }
                    };
                  })()}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />

                <div className="space-y-4">
                  <div
                    className="w-16 h-16 bg-gradient-to-br from-electric-amethyst to-cyber-teal rounded-2xl flex items-center justify-center mx-auto animate-float cursor-pointer hover:scale-110 transition-transform"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-8 w-8 text-white" />
                  </div>
                  <div>
                    <p className="text-lg font-medium text-off-white">
                      {selectedFile ? selectedFile.name : 'Drop your media file here or click to browse'}
                    </p>
                    <p className="text-sm text-off-white/70">
                      Supports MP4, AVI, MOV, MKV, WebM, MP3, WAV, M4A, FLAC, AAC
                      {quotaData && (
                        <> (Max {quotaData.limits.maxVideoSize > quotaData.limits.maxAudioSize
                          ? `${Math.floor(quotaData.limits.maxVideoSize / (1024 * 1024))}MB video`
                          : `${Math.floor(quotaData.limits.maxAudioSize / (1024 * 1024))}MB audio`})</>
                      )}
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
                      {selectedFile && quotaData && selectedFile.size > getMaxFileSize(selectedFile.type, quotaData) && (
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
            </>
          )}

          {/* Link Input */}
          {inputMode === 'link' && (
            <div className="dashboard-card space-y-4">
              <div>
                <label htmlFor="linkUrl" className="block text-sm font-medium mb-2 text-off-white">
                  Video URL
                </label>
                <input
                  id="linkUrl"
                  type="url"
                  value={linkUrl}
                  onChange={(e) => { setLinkUrl(e.target.value); setLinkError(null); setLinkSuccess(null); }}
                  className="w-full px-4 py-3 bg-glassmorphism border border-electric-amethyst/20 rounded-xl focus:outline-none focus:ring-2 focus:ring-electric-amethyst/50 focus:border-transparent text-off-white placeholder-off-white/50"
                  placeholder="https://x.com/user/status/..."
                />
                <p className="mt-2 text-xs text-off-white/60">
                  Supports X (Twitter), TikTok, Instagram, Facebook, Reddit,
                  Twitch clips, Vimeo, and more. YouTube is not supported right now.
                </p>
              </div>
              <div>
                <label htmlFor="linkQuality" className="block text-sm font-medium mb-2 text-off-white">
                  Video Quality
                </label>
                <select
                  id="linkQuality"
                  value={linkQuality}
                  onChange={(e) => setLinkQuality(e.target.value as '360' | '720' | '1080')}
                  className="w-full px-4 py-3 bg-glassmorphism border border-electric-amethyst/20 rounded-xl focus:outline-none focus:ring-2 focus:ring-electric-amethyst/50 focus:border-transparent text-off-white"
                >
                  <option value="360">360p</option>
                  <option value="720">720p</option>
                  <option value="1080">1080p</option>
                </select>
              </div>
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
          <div className="space-y-6 dashboard-card animate-scale-in">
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

            {/* Processing Enhancements */}
            <EnhancementOptions
              vocalSeparation={watch('vocalSeparation') || false}
              llmEnhancement={watch('llmEnhancement') || false}
              translation={watch('translation') || false}
              onVocalSeparationChange={(value) => setValue('vocalSeparation', value)}
              onLlmEnhancementChange={(value) => setValue('llmEnhancement', value)}
              onTranslationChange={(value) => setValue('translation', value)}
              isFeatureEnabled={isFeatureEnabled}
              tierFeatures={tierFeatures}
            />

            {/* Subtitle Rendering Options */}
            <SubtitleOptions
              value={watch('subtitleMode') || 'burn'}
              onChange={(value: 'export' | 'soft' | 'burn') => setValue('subtitleMode', value)}
            />

            {/* Font Size Slider - Only show when burn mode is selected */}
            {watch('subtitleMode') === 'burn' && (
              <div>
                <label htmlFor="fontSize" className="block text-sm font-medium mb-2 text-off-white">
                  Font Size: {fontSize}
                </label>
                <input
                  id="fontSize"
                  type="range"
                  min="16"
                  max="72"
                  value={fontSize}
                  onChange={(e) => {
                    setFontSize(Number(e.target.value));
                    setFontSizeManuallyChanged(true);
                  }}
                  className="w-full h-2 bg-glassmorphism rounded-lg appearance-none cursor-pointer accent-electric-amethyst"
                  style={{
                    background: `linear-gradient(to right, rgb(139, 92, 246) 0%, rgb(139, 92, 246) ${((fontSize - 16) / (72 - 16)) * 100}%, rgba(139, 92, 246, 0.3) ${((fontSize - 16) / (72 - 16)) * 100}%, rgba(139, 92, 246, 0.3) 100%)`
                  }}
                />
                <div className="flex justify-between text-xs text-off-white/60 mt-1">
                  <span>16</span>
                  <span className="text-off-white/80 font-medium">{fontSize}</span>
                  <span>72</span>
                </div>
              </div>
            )}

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
            type={inputMode === 'link' ? 'button' : 'submit'}
            onClick={inputMode === 'link' ? () => handleLinkSubmit(getValues()) : undefined}
            className="w-full py-4 bg-gradient-to-r from-electric-amethyst to-cyber-teal text-white font-semibold rounded-xl hover-lift hover-glow disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300"
            disabled={
              isUploading ||
              uploadMutation.isPending ||
              (inputMode === 'file' && (!!durationError || (quotaData && quotaData.usage.remainingVideos === 0))) ||
              (inputMode === 'link' && !linkUrl.trim())
            }
          >
            {isUploading || uploadMutation.isPending ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-current mr-2 inline-block"></div>
              </>
            ) : inputMode === 'link' ? (
              <>
                <Play className="h-5 w-5 mr-2 inline-block" />
                Import & Process Link
              </>
            ) : (
              <>
                <Upload className="h-5 w-5 mr-2 inline-block" />
                Upload & Process Media
              </>
            )}
          </button>

          {/* Link import messages (shown next to the button) */}
          {inputMode === 'link' && linkError && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-sm text-destructive flex items-center space-x-2">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>{linkError}</span>
            </div>
          )}
          {inputMode === 'link' && linkSuccess && (
            <div className="p-3 bg-cyber-teal/10 border border-cyber-teal/30 rounded-lg text-sm text-cyber-teal flex items-center space-x-2">
              <CheckCircle className="h-4 w-4 flex-shrink-0" />
              <span>{linkSuccess}</span>
            </div>
          )}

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