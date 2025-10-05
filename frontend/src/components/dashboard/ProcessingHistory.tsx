import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Play, RefreshCw } from 'lucide-react';
import api from '@/lib/api';
import VideoItem from './VideoItem';

interface Video {
  id: string;
  title: string;
  fileName: string;
  status: 'UPLOADING' | 'UPLOADED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  progress: number;
  currentStep: string;
  createdAt: string;
  artifactCount: number;
}

const ProcessingHistory = () => {
  const [pollingVideo, setPollingVideo] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['videos'],
    queryFn: async () => {
      const response = await api.get('/api/video/list');
      return response.data.videos as Video[];
    },
    refetchInterval: 10000, // Refetch every 10 seconds
  });

  // Poll for specific video status updates
  useEffect(() => {
    if (!pollingVideo) return;

    const interval = setInterval(async () => {
      try {
        const response = await api.get(`/api/video/status/${pollingVideo}`);
        const videoData = response.data;

        // Update the video in the list if status changed
        if (videoData.status === 'COMPLETED' || videoData.status === 'FAILED') {
          setPollingVideo(null);
          // Invalidate cache to ensure all components using videos query are updated
          queryClient.invalidateQueries({ queryKey: ['videos'] });
          refetch();
        }
      } catch (error) {
        console.error('Error polling video status:', error);
        setPollingVideo(null);
      }
    }, 5000); // Poll every 5 seconds

    return () => clearInterval(interval);
  }, [pollingVideo, refetch]);

  if (isLoading) {
    return (
      <div className="bg-card border rounded-lg p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-muted rounded w-1/4"></div>
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-16 bg-muted rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-card border rounded-lg p-6">
        <div className="bg-destructive/10 border border-destructive/20 text-destructive px-4 py-3 rounded-md mb-4">
          Failed to load processing history
        </div>
        <Button onClick={() => refetch()}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="bg-card border rounded-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold">Processing History</h2>
        <Button onClick={() => refetch()} variant="outline" size="sm">
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {data && data.length === 0 ? (
        <div className="text-center py-12">
          <Play className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium text-muted-foreground mb-2">No videos yet</h3>
          <p className="text-muted-foreground">Upload your first video to get started</p>
        </div>
      ) : (
        <div className="space-y-4">
          {data?.map((video) => (
            <VideoItem
              key={video.id}
              video={video}
              onMonitorProgress={setPollingVideo}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default ProcessingHistory;