import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Download, RefreshCw, Clock, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import api from '@/lib/api';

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

interface Artifact {
  id: string;
  type: string;
  fileSize: number;
  executionTimeMinutes: number;
  createdAt: string;
}

interface Props {
  video: Video;
  onMonitorProgress?: (id: string) => void;
}

const VideoItem: React.FC<Props> = ({ video, onMonitorProgress }) => {
  const [selectedArtifactId, setSelectedArtifactId] = useState<string | null>(null);

  const { data: artifacts = [], isLoading: artifactsLoading, error: artifactsError, refetch: refetchArtifacts } = useQuery({
    queryKey: ['video-status', video.id],
    queryFn: async () => {
      const response = await api.get(`/api/video/status/${video.id}`);
      return response.data.artifacts || [];
    },
    enabled: video.status === 'COMPLETED',
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const handleDownload = async (artifactId: string) => {
    try {
      const response = await api.get(`/api/video/artifact/${artifactId}/url`);
      const { url } = response.data;

      if (!url) {
        throw new Error('Download URL not available');
      }

      // Create a temporary anchor element to trigger download
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Reset selection after download
      setSelectedArtifactId(null);
    } catch (error) {
      console.error('Error downloading artifact:', error);
      alert('Download failed. The artifact might not be ready yet. Please try again later.');
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'FAILED':
        return <XCircle className="h-5 w-5 text-red-500" />;
      case 'PROCESSING':
        return <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />;
      case 'UPLOADING':
      case 'UPLOADED':
        return <Clock className="h-5 w-5 text-yellow-500" />;
      default:
        return <Clock className="h-5 w-5 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return 'text-green-600 bg-green-50';
      case 'FAILED':
        return 'text-red-600 bg-red-50';
      case 'PROCESSING':
        return 'text-blue-600 bg-blue-50';
      case 'UPLOADING':
      case 'UPLOADED':
        return 'text-yellow-600 bg-yellow-50';
      default:
        return 'text-gray-600 bg-gray-50';
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getArtifactDisplayName = (type: string) => {
    switch (type.toLowerCase()) {
      case 'srt':
        return 'Subtitles (.srt)';
      case 'json':
        return 'Subtitles (.json)';
      case 'mp4':
        return 'Video Clip (.mp4)';
      case 'vtt':
        return 'WebVTT (.vtt)';
      default:
        return type.toUpperCase();
    }
  };

  return (
    <div className="border rounded-lg p-4">
      <div className="flex items-start justify-between mb-4 min-w-0">
        <div className="flex-1 min-w-0 pr-4">
          <h3 className="font-medium text-lg mb-1 truncate" title={video.title}>
            {video.title.length > 60 ? `${video.title.substring(0, 60)}...` : video.title}
          </h3>
          <p className="text-sm text-muted-foreground mb-2 truncate" title={video.fileName}>{video.fileName}</p>
          <p className="text-xs text-muted-foreground">
            Created: {formatDate(video.createdAt)}
          </p>
        </div>
        <div className={`flex items-center space-x-2 px-3 py-1 rounded-full text-sm font-medium flex-shrink-0 ${getStatusColor(video.status)}`}>
          {getStatusIcon(video.status)}
          <span>{video.status}</span>
        </div>
      </div>

      {(video.status === 'UPLOADING' || video.status === 'PROCESSING') && (
        <div className="mb-4">
          <div className="flex justify-between text-sm mb-1">
            <span>{video.currentStep}</span>
            <span>{video.progress}%</span>
          </div>
          <div className="w-full bg-muted rounded-full h-2">
            <div
              className="bg-primary h-2 rounded-full transition-all duration-300"
              style={{ width: `${video.progress}%` }}
            ></div>
          </div>
        </div>
      )}

      {video.status === 'COMPLETED' && (
        <div className="border-t pt-4">
          <h4 className="font-medium mb-3">Generated Files ({artifacts.length})</h4>
          {artifactsLoading && (
            <div className="flex items-center space-x-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading artifacts...</span>
            </div>
          )}
          {artifactsError && (
            <div className="bg-destructive/10 border border-destructive/20 text-destructive px-4 py-3 rounded-md mb-4">
              Failed to load artifacts.{' '}
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetchArtifacts()}
                className="mt-2"
              >
                Retry
              </Button>
            </div>
          )}
          {artifacts.length > 0 && !artifactsLoading && !artifactsError && (
            <div className="space-y-3">
              <select
                value={selectedArtifactId || ''}
                onChange={(e) => setSelectedArtifactId(e.target.value || null)}
                className="w-full p-3 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent bg-background"
              >
                <option value="">Select an artifact to download</option>
                {artifacts.map((art: Artifact) => (
                  <option key={art.id} value={art.id}>
                    {getArtifactDisplayName(art.type)} - {formatSize(art.fileSize)} -{' '}
                    {new Date(art.createdAt).toLocaleString()}
                  </option>
                ))}
              </select>
              {selectedArtifactId && (
                <Button
                  onClick={() => {
                    const selectedArtifact = artifacts.find((a: Artifact) => a.id === selectedArtifactId);
                    if (selectedArtifact) {
                      handleDownload(selectedArtifact.id);
                    }
                  }}
                  className="w-full justify-start"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download {getArtifactDisplayName(artifacts.find((a: Artifact) => a.id === selectedArtifactId)?.type || '')}
                </Button>
              )}
            </div>
          )}
          {artifacts.length === 0 && !artifactsLoading && !artifactsError && (
            <p className="text-muted-foreground text-sm">No artifacts available yet. Please wait a moment.</p>
          )}
        </div>
      )}

      {video.status === 'PROCESSING' && (
        <div className="border-t pt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onMonitorProgress?.(video.id)}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Monitor Progress
          </Button>
        </div>
      )}
    </div>
  );
};

export default VideoItem;