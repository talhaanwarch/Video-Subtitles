import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Upload, Settings, Play } from 'lucide-react';
import api from '@/lib/api';

const uploadSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  video: z.any().refine((file) => file && file.length > 0, 'Video file is required'),
  // Configuration options
  vocalSeparation: z.boolean(),
  whisperModel: z.enum(['base', 'small', 'medium', 'large-v3']),
  llmEnhancement: z.boolean(),
  translation: z.boolean(),
  targetLanguage: z.string().optional(),
});

type UploadForm = z.infer<typeof uploadSchema>;

const VideoUploadForm = () => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const queryClient = useQueryClient();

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
      vocalSeparation: false,
      whisperModel: 'large-v3',
      llmEnhancement: false,
      translation: false,
    },
  });

  const translationEnabled = watch('translation');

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
    formData.append('video', data.video[0]);
    formData.append('title', data.title);
    if (data.description) {
      formData.append('description', data.description);
    }

    // Build configuration object
    const config = {
      video: {
        input_language: 'en',
      },
      audio: {
        separation: {
          enabled: data.vocalSeparation,
        },
      },
      asr: {
        backend: 'local_whisper',
        whisper_model: data.whisperModel,
      },
      llm: {
        backend: 'openrouter',
        model: 'google/gemini-2.0-flash-001',
        enhancer: {
          enabled: data.llmEnhancement,
        },
        translator: {
          enabled: data.translation,
          target_language: data.targetLanguage || 'ur',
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
              Video Title *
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

          <div>
            <label htmlFor="video" className="block text-sm font-medium mb-2">
              Video File *
            </label>
            <input
              id="video"
              type="file"
              accept="video/*"
              {...register('video')}
              className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
            />
            {errors.video && (
              <p className="text-destructive text-sm mt-1">{String(errors.video?.message || '')}</p>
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
                className="rounded border-input"
              />
              <label htmlFor="vocalSeparation" className="text-sm font-medium">
                Enable Vocal Separation
              </label>
            </div>

            <div>
              <label htmlFor="whisperModel" className="block text-sm font-medium mb-2">
                Whisper Model
              </label>
              <select
                id="whisperModel"
                {...register('whisperModel')}
                className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
              >
                <option value="base">Base (Fastest)</option>
                <option value="small">Small</option>
                <option value="medium">Medium</option>
                <option value="large-v3">Large v3 (Best Quality)</option>
              </select>
            </div>

            <div className="flex items-center space-x-3">
              <input
                id="llmEnhancement"
                type="checkbox"
                {...register('llmEnhancement')}
                className="rounded border-input"
              />
              <label htmlFor="llmEnhancement" className="text-sm font-medium">
                Enable LLM Enhancement
              </label>
            </div>

            <div className="flex items-center space-x-3">
              <input
                id="translation"
                type="checkbox"
                {...register('translation')}
                className="rounded border-input"
              />
              <label htmlFor="translation" className="text-sm font-medium">
                Enable Translation
              </label>
            </div>

            {translationEnabled && (
              <div>
                <label htmlFor="targetLanguage" className="block text-sm font-medium mb-2">
                  Target Language
                </label>
                <select
                  id="targetLanguage"
                  {...register('targetLanguage')}
                  className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                >
                  <option value="ur">Urdu</option>
                  <option value="es">Spanish</option>
                  <option value="fr">French</option>
                  <option value="de">German</option>
                  <option value="it">Italian</option>
                  <option value="pt">Portuguese</option>
                  <option value="ru">Russian</option>
                  <option value="ja">Japanese</option>
                  <option value="ko">Korean</option>
                  <option value="zh">Chinese</option>
                </select>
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
          disabled={isUploading || uploadMutation.isPending}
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