import { useQuery } from '@tanstack/react-query';
import { BarChart3, Clock, HardDrive, FileText } from 'lucide-react';
import api from '@/lib/api';

interface AnalyticsData {
  totalCompletedTasks: number;
  totalVideoFileSize: number;
  totalArtifactFileSize: number;
  totalFileSize: number;
  totalDuration: number;
  totalDurationFormatted: string;
  averageTaskDuration: number;
  averageFileSize: number;
  totalArtifacts: number;
}

const AnalyticsSummary = () => {
  const { data, isLoading, error } = useQuery({
    queryKey: ['analytics-summary'],
    queryFn: async () => {
      const response = await api.get('/api/analytics/summary');
      return response.data as AnalyticsData;
    },
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-card border rounded-lg p-6 animate-pulse">
            <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
            <div className="h-8 bg-muted rounded w-1/2"></div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-destructive/10 border border-destructive/20 text-destructive px-4 py-3 rounded-md">
        Failed to load analytics data
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Analytics Summary</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-card border rounded-lg p-6">
          <div className="flex items-center space-x-3 mb-4">
            <BarChart3 className="h-8 w-8 text-primary" />
            <div>
              <p className="text-sm text-muted-foreground">Total Videos</p>
              <p className="text-2xl font-bold">{data?.totalCompletedTasks || 0}</p>
            </div>
          </div>
        </div>

        <div className="bg-card border rounded-lg p-6">
          <div className="flex items-center space-x-3 mb-4">
            <Clock className="h-8 w-8 text-primary" />
            <div>
              <p className="text-sm text-muted-foreground">Total Duration</p>
              <p className="text-2xl font-bold">{data?.totalDurationFormatted || '0s'}</p>
            </div>
          </div>
        </div>

        <div className="bg-card border rounded-lg p-6">
          <div className="flex items-center space-x-3 mb-4">
            <HardDrive className="h-8 w-8 text-primary" />
            <div>
              <p className="text-sm text-muted-foreground">Total File Size</p>
              <p className="text-2xl font-bold">{formatFileSize(data?.totalFileSize || 0)}</p>
            </div>
          </div>
        </div>

        <div className="bg-card border rounded-lg p-6">
          <div className="flex items-center space-x-3 mb-4">
            <FileText className="h-8 w-8 text-primary" />
            <div>
              <p className="text-sm text-muted-foreground">Total Artifacts</p>
              <p className="text-2xl font-bold">{data?.totalArtifacts || 0}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsSummary;