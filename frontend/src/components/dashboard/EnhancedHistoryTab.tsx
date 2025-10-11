import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth';
import {
  Play,
  RefreshCw,
  Clock,
  FileVideo,
  CheckCircle,
  AlertCircle,
  Download,
  Calendar,
  HardDrive,
  Zap,
  Search,
  ChevronDown,
  Loader2
} from 'lucide-react';
import api from '@/lib/api';
import { useScrollAnimation } from '@/hooks/useScrollAnimation';
import { Button } from '@/components/ui/button';
import FeedbackModal from '@/components/feedback/FeedbackModal';
import FeedbackButton from '@/components/feedback/FeedbackButton';

interface Video {
  id: string;
  title: string;
  fileName: string;
  status: 'UPLOADING' | 'UPLOADED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  progress: number;
  currentStep: string;
  createdAt: string;
  artifactCount: number;
  fileSize?: number;
  duration?: number;
  thumbnailUrl?: string;
}

interface Artifact {
  id: string;
  type: string;
  fileSize: number;
  executionTimeMinutes: number;
  createdAt: string;
}

const EnhancedHistoryTab = () => {
  const { isAuthenticated } = useAuthStore();

  const [pollingVideo, setPollingVideo] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [expandedVideos, setExpandedVideos] = useState<Set<string>>(new Set());
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<{ id: string; title: string } | null>(null);
  const { ref, isVisible } = useScrollAnimation({ threshold: 0.1 });


  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['videos'],
    queryFn: async () => {
      const response = await api.get('/api/video/list');
      return response.data.videos as Video[];
    },
    refetchInterval: 10000,
    enabled: isAuthenticated, // Only run query if user is authenticated
  });

  // Poll for specific video status updates
  useEffect(() => {
    if (!pollingVideo) return;

    const interval = setInterval(async () => {
      try {
        const response = await api.get(`/api/video/status/${pollingVideo}`);
        const videoData = response.data;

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
    }, 5000);

    return () => clearInterval(interval);
  }, [pollingVideo, refetch]);

  // Filter videos based on search and status
  const filteredVideos = data?.filter(video => {
    const matchesSearch = video.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         video.fileName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterStatus === 'all' || video.status === filterStatus;
    return matchesSearch && matchesFilter;
  }) || [];

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'UPLOADING':
        return <RefreshCw className="h-4 w-4 animate-spin text-blue-400" />;
      case 'UPLOADED':
        return <Clock className="h-4 w-4 text-yellow-400" />;
      case 'PROCESSING':
        return <Zap className="h-4 w-4 text-blue-400 animate-pulse" />;
      case 'COMPLETED':
        return <CheckCircle className="h-4 w-4 text-green-400" />;
      case 'FAILED':
        return <AlertCircle className="h-4 w-4 text-red-400" />;
      default:
        return <Clock className="h-4 w-4 text-gray-400" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const baseClasses = "status-badge";
    switch (status) {
      case 'UPLOADING':
        return `${baseClasses} status-processing`;
      case 'UPLOADED':
        return `${baseClasses} status-uploaded`;
      case 'PROCESSING':
        return `${baseClasses} status-processing`;
      case 'COMPLETED':
        return `${baseClasses} status-completed`;
      case 'FAILED':
        return `${baseClasses} status-failed`;
      default:
        return baseClasses;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'Unknown';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds) return 'Unknown';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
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
      case 'vtt':
        return 'WebVTT (.vtt)';
      case 'json':
        return 'Subtitles (.json)';
      case 'video':
        return 'Video (.mp4)';
      case 'audio':
        return 'Audio (.mp3)';
      case 'vocals':
        return 'Vocals (.wav)';
      case 'subtitles_srt_enhanced':
        return 'Enhanced Subtitles (.srt)';
      case 'subtitles_json_enhanced':
        return 'Enhanced Subtitles (.json)';
      case 'subtitles_srt_translated':
        return 'Translated Subtitles (.srt)';
      case 'subtitles_json_translated':
        return 'Translated Subtitles (.json)';
      case 'final_video':
        return 'Final Video (.mp4)';
      case 'subtitles_summary':
        return 'Subtitles Summary (.txt)';
      default:
        return type.toUpperCase();
    }
  };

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
    } catch (error) {
      console.error('Error downloading artifact:', error);
      alert('Download failed. The artifact might not be ready yet. Please try again later.');
    }
  };

  const toggleVideoExpansion = (videoId: string) => {
    const newExpanded = new Set(expandedVideos);
    if (newExpanded.has(videoId)) {
      newExpanded.delete(videoId);
    } else {
      newExpanded.add(videoId);
    }
    setExpandedVideos(newExpanded);
  };

  const openFeedbackModal = (videoId: string, videoTitle: string) => {
    console.log('openFeedbackModal called with:', { videoId, videoTitle });
    setSelectedVideo({ id: videoId, title: videoTitle });
    setFeedbackModalOpen(true);
    console.log('Modal state set to open:', { selectedVideo: { id: videoId, title: videoTitle }, feedbackModalOpen: true });
  };

  const closeFeedbackModal = () => {
    setFeedbackModalOpen(false);
    setSelectedVideo(null);
  };

  // VideoListItem component for list-style display
  const VideoListItem: React.FC<{
    video: Video;
    index: number;
    expanded: boolean;
    onToggleExpand: () => void;
    onDownload: (artifactId: string) => void;
    onPoll: (id: string) => void;
    onFeedback: (id: string, title: string) => void;
    getStatusIcon: (status: string) => React.ReactNode;
    getStatusBadge: (status: string) => string;
    formatDate: (date: string) => string;
    formatFileSize: (bytes?: number) => string;
    formatDuration: (seconds?: number) => string;
    getArtifactDisplayName: (type: string) => string;
    formatSize: (bytes: number) => string;
  }> = ({
    video,
    index,
    expanded,
    onToggleExpand,
    onDownload,
    onPoll,
    onFeedback,
    getStatusIcon,
    getStatusBadge,
    formatDate,
    formatFileSize,
    formatDuration,
    getArtifactDisplayName,
    formatSize
  }) => {
    const { data: artifacts = [], isLoading: artifactsLoading } = useQuery({
      queryKey: ['video-status', video.id],
      queryFn: async () => {
        const response = await api.get(`/api/video/status/${video.id}`);
        return response.data.artifacts || [];
      },
      enabled: video.status === 'COMPLETED',
      staleTime: 5 * 60 * 1000, // 5 minutes
      refetchOnWindowFocus: false,
      retry: 2,
    });

    return (
      <div className="border border-electric-amethyst/20 rounded-lg p-4 hover:bg-electric-amethyst/5 transition-all duration-200" style={{ animationDelay: `${index * 0.05}s` }}>
        <div className="flex items-center justify-between min-w-0">
          <div className="flex items-center space-x-4 flex-1 min-w-0">
            {/* Video Icon/Thumbnail */}
            <div className="w-12 h-12 bg-gradient-to-br from-electric-amethyst/20 to-cyber-teal/20 rounded-lg flex items-center justify-center flex-shrink-0">
              <FileVideo className="h-6 w-6 text-electric-amethyst/70" />
            </div>

            {/* Video Info */}
            <div className="flex-1 min-w-0 pr-4">
              <div className="flex items-start justify-between mb-1">
                <h3 className="font-semibold text-off-white truncate flex-1 mr-3" title={video.title}>
                  {video.title.length > 50 ? `${video.title.substring(0, 50)}...` : video.title}
                </h3>
                <div className={`${getStatusBadge(video.status)} flex-shrink-0`}>
                  {getStatusIcon(video.status)}
                  <span className="text-xs">{video.status}</span>
                </div>
              </div>
              <p className="text-sm text-off-white/70 truncate mb-2" title={video.fileName}>{video.fileName}</p>
              
              <div className="flex items-center space-x-4 text-xs text-off-white/50">
                <div className="flex items-center space-x-1">
                  <Calendar className="h-3 w-3" />
                  <span>{formatDate(video.createdAt)}</span>
                </div>
                {video.fileSize && (
                  <div className="flex items-center space-x-1">
                    <HardDrive className="h-3 w-3" />
                    <span>{formatFileSize(video.fileSize)}</span>
                  </div>
                )}
                {video.duration && (
                  <div className="flex items-center space-x-1">
                    <Clock className="h-3 w-3" />
                    <span>{formatDuration(video.duration)}</span>
                  </div>
                )}
                {video.artifactCount > 0 && (
                  <div className="flex items-center space-x-1">
                    <FileVideo className="h-3 w-3" />
                    <span>{video.artifactCount} artifacts</span>
                  </div>
                )}
              </div>

              {/* Progress Bar for Processing Videos */}
              {video.status === 'PROCESSING' && (
                <div className="mt-2">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-electric-amethyst animate-pulse">{video.currentStep}</span>
                    <span>{video.progress}%</span>
                  </div>
                  <div className="w-full bg-black/30 rounded-full h-1">
                    <div
                      className="h-full bg-gradient-to-r from-electric-amethyst to-cyber-teal transition-all duration-300"
                      style={{ width: `${video.progress}%` }}
                    ></div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center space-x-2 ml-4 flex-shrink-0">
            {video.status === 'COMPLETED' && (
              <>
                <FeedbackButton
                  onClick={() => onFeedback(video.id, video.title)}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onToggleExpand}
                  className="bg-cyber-teal/20 text-cyber-teal border-cyber-teal/30 hover:bg-cyber-teal/30 whitespace-nowrap"
                >
                  <Download className="h-4 w-4 md:mr-2" />
                  <span className="hidden md:inline">
                    Download ({artifacts.length})
                  </span>
                  <ChevronDown className={`h-4 w-4 md:ml-2 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
                </Button>
              </>
            )}
            
            {video.status === 'PROCESSING' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPoll(video.id)}
                className="bg-blue-500/20 text-blue-400 border-blue-500/30 hover:bg-blue-500/30"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
            )}
          </div>
        </div>

        {/* Expanded Artifacts Section */}
        {expanded && video.status === 'COMPLETED' && (
          <div className="mt-4 pt-4 border-t border-electric-amethyst/20">
            <h4 className="font-medium text-off-white mb-3">Generated Files ({artifacts.length})</h4>
            {artifactsLoading ? (
              <div className="flex items-center space-x-2 text-off-white/50">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading artifacts...</span>
              </div>
            ) : artifacts.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {artifacts.map((artifact: Artifact) => (
                  <div
                    key={artifact.id}
                    className="flex items-center justify-between p-3 bg-glassmorphism border border-electric-amethyst/10 rounded-lg"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-off-white truncate">
                        {getArtifactDisplayName(artifact.type)}
                      </p>
                      <p className="text-xs text-off-white/50">
                        {formatSize(artifact.fileSize)} • {new Date(artifact.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onDownload(artifact.id)}
                      className="ml-2 text-cyber-teal hover:text-cyber-teal hover:bg-cyber-teal/20 transition-colors duration-200 flex-shrink-0"
                      title={`Download ${getArtifactDisplayName(artifact.type)}`}
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-off-white/50 text-sm">No artifacts available yet. Please wait a moment.</p>
            )}
          </div>
        )}

      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-glow-amethyst">Processing History</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="dashboard-card animate-pulse">
              <div className="h-4 bg-muted rounded w-3/4 mb-4"></div>
              <div className="h-32 bg-muted rounded mb-4"></div>
              <div className="space-y-2">
                <div className="h-3 bg-muted rounded w-full"></div>
                <div className="h-3 bg-muted rounded w-2/3"></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-glow-amethyst">Processing History</h2>
        </div>
        <div className="dashboard-card border-destructive/30 bg-destructive/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3 text-destructive">
              <AlertCircle className="h-5 w-5" />
              <span>Failed to load processing history</span>
            </div>
            <button
              onClick={() => refetch()}
              className="px-4 py-2 bg-destructive/20 text-destructive rounded-lg hover:bg-destructive/30 transition-colors"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className={`space-y-6 ${isVisible ? 'animate-fade-in-up' : ''}`}
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <h2 className="text-2xl font-bold text-glow-amethyst">Processing History</h2>
        <div className="flex items-center space-x-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-off-white/50" />
            <input
              type="text"
              placeholder="Search videos..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 bg-glassmorphism border border-electric-amethyst/20 rounded-lg focus:outline-none focus:ring-2 focus:ring-electric-amethyst/50 text-off-white placeholder-off-white/50"
            />
          </div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2 bg-glassmorphism border border-electric-amethyst/20 rounded-lg focus:outline-none focus:ring-2 focus:ring-electric-amethyst/50 text-off-white"
          >
            <option value="all">All Status</option>
            <option value="UPLOADING">Uploading</option>
            <option value="UPLOADED">Uploaded</option>
            <option value="PROCESSING">Processing</option>
            <option value="COMPLETED">Completed</option>
            <option value="FAILED">Failed</option>
          </select>
          <button
            onClick={() => refetch()}
            className="p-2 bg-glassmorphism border border-electric-amethyst/20 rounded-lg hover:bg-electric-amethyst/10 transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="metric-card">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
              <FileVideo className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-xs text-off-white/70">Total Submitted</p>
              <p className="text-lg font-bold">{data?.length || 0}</p>
            </div>
          </div>
        </div>
        
        <div className="metric-card">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-green-600 rounded-lg flex items-center justify-center">
              <CheckCircle className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-xs text-off-white/70">Completed</p>
              <p className="text-lg font-bold">{data?.filter(v => v.status === 'COMPLETED').length || 0}</p>
            </div>
          </div>
        </div>
        
        <div className="metric-card">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
              <Zap className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-xs text-off-white/70">Processing</p>
              <p className="text-lg font-bold">{data?.filter(v => v.status === 'PROCESSING').length || 0}</p>
            </div>
          </div>
        </div>
        
        <div className="metric-card">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-br from-red-500 to-red-600 rounded-lg flex items-center justify-center">
              <AlertCircle className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-xs text-off-white/70">Failed</p>
              <p className="text-lg font-bold">{data?.filter(v => v.status === 'FAILED').length || 0}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Video List */}
      {filteredVideos.length === 0 ? (
        <div className="dashboard-card text-center py-16">
          <Play className="h-16 w-16 text-off-white/30 mx-auto mb-4" />
          <h3 className="text-xl font-medium text-off-white/70 mb-2">
            {searchTerm || filterStatus !== 'all' ? 'No matching videos found' : 'No videos yet'}
          </h3>
          <p className="text-off-white/50">
            {searchTerm || filterStatus !== 'all'
              ? 'Try adjusting your search or filter criteria'
              : 'Upload your first video to get started'
            }
          </p>
        </div>
      ) : (
        <div className="dashboard-card">
          <div className="space-y-2">
            {filteredVideos.map((video, index) => (
              <VideoListItem
                key={video.id}
                video={video}
                index={index}
                expanded={expandedVideos.has(video.id)}
                onToggleExpand={() => toggleVideoExpansion(video.id)}
                onDownload={handleDownload}
                onPoll={(id: string) => setPollingVideo(id)}
                onFeedback={openFeedbackModal}
                getStatusIcon={getStatusIcon}
                getStatusBadge={getStatusBadge}
                formatDate={formatDate}
                formatFileSize={formatFileSize}
                formatDuration={formatDuration}
                getArtifactDisplayName={getArtifactDisplayName}
                formatSize={formatSize}
              />
            ))}
          </div>
        </div>
      )}

      {/* Feedback Modal */}
      {selectedVideo && (
        <FeedbackModal
          isOpen={feedbackModalOpen}
          onClose={closeFeedbackModal}
          videoId={selectedVideo.id}
          videoTitle={selectedVideo.title}
        />
      )}
    </div>
  );
};

export default EnhancedHistoryTab;