import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { uploadVideo, uploadAudio, type UploadConfig } from '@/services/api';
import type { UploadedVideo } from '@/types/api';
import { MAX_VIDEO_DURATION_MINUTES } from '@/lib/config';

const schema = z.object({
  title: z.string().min(2, 'Title is required'),
  video: z.any().optional(),
  audio: z.any().optional(),
  uploadType: z.enum(['video', 'audio']).default('video'),
  inputLanguage: z.string().optional(),
  context: z.string().optional(),
  separation: z.boolean().default(false),
  whisperModel: z.enum(['base', 'small', 'medium', 'large-v3']).default('large-v3'),
  llmEnhance: z.boolean().default(false),
  translate: z.boolean().default(false),
  targetLanguage: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export default function UploadForm({ onUploaded, onUploadProgress, onUploadStart }: { onUploaded: (video?: UploadedVideo) => void; onUploadProgress?: (percent: number) => void; onUploadStart?: (info: { title: string }) => void }) {
  const { register, handleSubmit, watch, formState: { errors }, reset } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { whisperModel: 'large-v3', separation: false, llmEnhance: false, translate: false },
  });
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const translateEnabled = watch('translate');
  const uploadType = watch('uploadType');




  const onSubmit = async (values: FormValues) => {
    const file = (values.uploadType === 'video' ? (values.video as FileList)?.[0] : (values.audio as FileList)?.[0]);
    if (!file) {
      alert(values.uploadType === 'video' ? 'Video file is required' : 'Audio file is required');
      return;
    }

    // Validate video duration using HTML5 video metadata
    const isTooLong = values.uploadType === 'video' ? await new Promise<boolean>((resolve) => {
      const tempVideo = document.createElement('video');
      tempVideo.preload = 'metadata';
      tempVideo.onloadedmetadata = () => {
        const durationSeconds = tempVideo.duration;
        const maxSeconds = MAX_VIDEO_DURATION_MINUTES * 60;
        URL.revokeObjectURL(tempVideo.src);
        resolve(durationSeconds > maxSeconds);
      };
      tempVideo.onerror = () => {
        // If metadata cannot be read, do not block upload here
        resolve(false);
      };
      tempVideo.src = URL.createObjectURL(file);
    }) : false;

    if (isTooLong) {
      alert(`Video length exceeds the allowed limit of ${MAX_VIDEO_DURATION_MINUTES} minutes.`);
      return;
    }
    const config: UploadConfig = {
      video: { input_language: values.inputLanguage || undefined },
      audio: { separation: { enabled: values.separation } },
      asr: { backend: 'local_whisper', whisper_model: values.whisperModel },
      llm: {
        backend: 'openrouter',
        model: 'google/gemini-2.0-flash-001',
        context: values.context || undefined,
        enhancer: { enabled: values.llmEnhance },
        translator: { enabled: values.translate, target_language: values.targetLanguage || undefined },
      },
      subtitles: { enabled: true, mode: 'burn' },
    };
    try {
      onUploadStart?.({ title: values.title });
      setUploading(true);
      setProgress(0);
      const uploaded = values.uploadType === 'video' ? await uploadVideo(file, values.title, config, (p) => {
        setProgress(p);
        onUploadProgress?.(p);
      }) : await uploadAudio(file, values.title, config, (p) => {
        setProgress(p);
        onUploadProgress?.(p);
      });
      reset();
      onUploaded(uploaded);
    } catch (e) {
      alert('Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4">
      <div>
        <label className="label">Title</label>
        <input className="input" placeholder="My demo video" {...register('title')} />
        {errors.title && <p className="mt-1 text-sm text-red-600">{errors.title.message}</p>}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="label">Upload Type</label>
          <select className="input" {...register('uploadType')}>
            <option value="video">Video</option>
            <option value="audio">Audio</option>
          </select>
        </div>
        {uploadType === 'video' ? (
          <div>
            <label className="label">Video File</label>
            <input type="file" accept="video/*" className="input" {...register('video')} />
            {errors.video && <p className="mt-1 text-sm text-red-600">{String((errors as any).video?.message)}</p>}
          </div>
        ) : (
          <div>
            <label className="label">Audio File</label>
            <input type="file" accept="audio/*" className="input" {...register('audio')} />
            {errors.audio && <p className="mt-1 text-sm text-red-600">{String((errors as any).audio?.message)}</p>}
          </div>
        )}
      </div>

      <div>
        <label className="label">Video language (optional)</label>
        <input className="input" placeholder="en, urdu, spanish..." {...register('inputLanguage')} />
      </div>

      <div>
        <label className="label">Context (optional)</label>
        <textarea 
          className="input min-h-[80px] resize-y" 
          placeholder="Provide additional context like speaker names, background information, technical terminology, or other relevant details to improve subtitle accuracy..."
          {...register('context')}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="card">
          <div className="font-medium">Audio & ASR</div>
          <div className="mt-3 flex items-center gap-2">
            <input id="sep" type="checkbox" className="h-4 w-4" {...register('separation')} />
            <label htmlFor="sep" className="text-sm">Enable vocal separation</label>
          </div>
          <div className="mt-3">
            <label className="label">Whisper model</label>
            <select className="input" {...register('whisperModel')}>
              <option value="base">base</option>
              <option value="small">small</option>
              <option value="medium">medium</option>
              <option value="large-v3">large-v3</option>
            </select>
          </div>
        </div>

        <div className="card">
          <div className="font-medium">LLM & Translation</div>
          <div className="mt-3 flex items-center gap-2">
            <input id="enh" type="checkbox" className="h-4 w-4" {...register('llmEnhance')} />
            <label htmlFor="enh" className="text-sm">Enable LLM enhancement</label>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <input id="tr" type="checkbox" className="h-4 w-4" {...register('translate')} />
            <label htmlFor="tr" className="text-sm">Enable translation</label>
          </div>
          {translateEnabled && (
            <div className="mt-3">
              <label className="label">Target language</label>
              <input className="input" placeholder="urdu" {...register('targetLanguage')} />
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button className="btn" type="submit" disabled={uploading}>Upload</button>
        {uploading && (
          <div className="flex items-center gap-2 text-sm">
            <div className="h-2 w-40 overflow-hidden rounded bg-gray-200 dark:bg-gray-800">
              <div className="h-2 bg-brand" style={{ width: `${progress}%` }} />
            </div>
            <span>{progress}%</span>
          </div>
        )}
      </div>
    </form>
  );
}


