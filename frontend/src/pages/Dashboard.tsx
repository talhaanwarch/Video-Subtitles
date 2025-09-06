import { useState } from 'react';
import Navbar from '@/components/Navbar';
import { useAuth } from '@/hooks/useAuth';
import { useQueries, useQuery } from '@tanstack/react-query';
import { getAnalyticsSummary, getVideoStatus } from '@/services/api';
import AnalyticsCard from '@/components/AnalyticsCard';
import UploadForm from '@/components/UploadForm';
import VideoTable from '@/components/VideoTable';
import type { UploadedVideo } from '@/types/api';
import ProgressBar from '@/components/ProgressBar';

function formatBytes(bytes: number) {
  if (!bytes && bytes !== 0) return '-';
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data, refetch, isFetching } = useQuery({
    queryKey: ['analytics-summary'],
    queryFn: getAnalyticsSummary,
    refetchInterval: 30000,
  });

  // Track currently uploading/processing video
  const [currentVideo, setCurrentVideo] = useState<UploadedVideo | null>(null);

  // Poll status for the current video
  useQueries({
    queries: currentVideo ? [
      {
        queryKey: ['current-video-status', currentVideo.id],
        queryFn: () => getVideoStatus(currentVideo.id),
        refetchInterval: 3000,
        enabled: true,
        onSuccess: (status) => {
          setCurrentVideo((prev) => prev ? { ...prev, status: status.status, progress: status.progress, currentStep: status.currentStep ?? prev.currentStep } : prev);
        }
      }
    ] : []
  });

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-zinc-900">
      <Navbar />
      <main className="container-narrow space-y-6 py-8">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold">Welcome, {user?.name || user?.email}</h2>
              <p className="text-sm text-gray-600 dark:text-gray-300">Manage your subtitle processing tasks</p>
            </div>
            <button className="btn" onClick={() => refetch()} disabled={isFetching}>Refresh</button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            <AnalyticsCard title="Total Videos Processed" value={data?.totalCompletedTasks ?? 0} />
            <AnalyticsCard title="Total Processing Time" value={data?.totalDurationFormatted ?? '-'} />
            <AnalyticsCard title="Total File Size" value={formatBytes(data?.totalFileSize ?? 0)} />
          </div>
        </section>

        <section>
          <h3 className="mb-3 text-lg font-semibold">Upload a new video</h3>
          <UploadForm onUploaded={(video) => { if (video) setCurrentVideo(video); refetch(); }} />
        </section>

        {currentVideo && currentVideo.status !== 'COMPLETED' && currentVideo.status !== 'FAILED' && (
          <section className="card">
            <div className="mb-2 text-lg font-semibold">Current Processing</div>
            <div className="text-sm text-gray-600 dark:text-gray-300">{currentVideo.title}</div>
            <div className="mt-2 flex items-center gap-2">
              <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-xs dark:bg-gray-800">
                {currentVideo.status}{currentVideo.currentStep ? ` • ${currentVideo.currentStep}` : ''}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <div className="flex-1"><ProgressBar value={currentVideo.progress} /></div>
              <span className="w-12 text-right tabular-nums">{currentVideo.progress}%</span>
            </div>
          </section>
        )}

        <section>
          <VideoTable />
        </section>
      </main>
    </div>
  );
}


