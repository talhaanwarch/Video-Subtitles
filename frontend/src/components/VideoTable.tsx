import dayjs from 'dayjs';
import { useMemo } from 'react';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { getArtifactUrl, getVideoList, getVideoStatus, getVideosWithArtifacts } from '@/services/api';
import type { VideoItem } from '@/types/api';
import ProgressBar from './ProgressBar';

export default function VideoTable() {
  const queryClient = useQueryClient();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['videos'],
    queryFn: () => getVideoList(),
    refetchInterval: 10000,
  });

  const videos = data?.videos || [];
  
  // Fetch artifacts list via paginated endpoint and merge into video list by id
  const { data: artifactsPage, refetch: refetchArtifacts } = useQuery({
    queryKey: ['videos-with-artifacts', { page: 1, limit: 50 }],
    queryFn: () => getVideosWithArtifacts(1, 50),
    refetchInterval: 10000,
    onSuccess: (artifactPage) => {
      queryClient.setQueryData(['videos'], (old: any) => {
        if (!old) return old;
        const artifactsByVideo: Record<string, any[]> = {};
        for (const v of artifactPage.videos) {
          artifactsByVideo[v.id] = v.artifacts || [];
        }
        const updated = old.videos.map((item: any) => ({
          ...item,
          artifacts: artifactsByVideo[item.id] ?? item.artifacts
        }));
        return { ...old, videos: updated };
      });
    }
  });

  const artifactsByVideoId = useMemo(() => {
    const map: Record<string, { id: string; type: string }[]> = {};
    if (artifactsPage?.videos) {
      for (const v of artifactsPage.videos) {
        map[v.id] = v.artifacts || [];
      }
    }
    return map;
  }, [artifactsPage]);

  // Poll status only for videos that are still processing or recently uploaded
  const processing = videos.filter(v => v.status === 'PROCESSING' || v.status === 'UPLOADED');
  useQueries({
    queries: processing.map((v) => ({
      queryKey: ['video-status', v.id],
      queryFn: () => getVideoStatus(v.id),
      refetchInterval: 5000,
      enabled: true,
      onSuccess: (status) => {
        queryClient.setQueryData(['videos'], (old: any) => {
          if (!old) return old;
          const updated = old.videos.map((item: any) => (
            item.id === v.id ? { ...item, status: status.status, progress: status.progress, currentStep: status.currentStep, artifacts: status.artifacts ?? item.artifacts } : item
          ));
          return { ...old, videos: updated };
        });
      },
    }))
  });

  const onGetArtifactUrl = async (artifactId: string) => {
    try {
      const { url } = await getArtifactUrl(artifactId);
      window.open(url, '_blank');
    } catch (e) {
      alert('Failed to get artifact URL');
    }
  };

  if (isLoading) return <div className="card">Loading videos...</div>;

  return (
    <div className="card overflow-x-auto">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-lg font-semibold">Processing History</div>
        <button className="btn" onClick={() => { refetch(); refetchArtifacts(); }}>Refresh</button>
      </div>
      <table className="min-w-full text-sm">
        <thead className="text-left text-gray-600 dark:text-gray-300">
          <tr>
            <th className="p-2">Title</th>
            <th className="p-2">Created</th>
            <th className="p-2">Artifacts</th>
          </tr>
        </thead>
        <tbody>
          {videos.map((v) => (
            <tr key={v.id} className="border-t border-gray-100 dark:border-gray-800">
              <td className="p-2 font-medium">{v.title}</td>
              <td className="p-2">{dayjs(v.createdAt).format('YYYY-MM-DD HH:mm')}</td>
              <td className="p-2">
                <div className="flex flex-wrap gap-2">
                  {(artifactsByVideoId[v.id] || v.artifacts || []).map((a) => (
                    <button
                      key={a.id}
                      className="rounded bg-gray-100 px-2 py-1 text-xs hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700"
                      onClick={() => onGetArtifactUrl(a.id)}
                      title={`Download ${a.type}`}
                    >{a.type}</button>
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


