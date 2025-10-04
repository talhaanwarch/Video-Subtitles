import { useQuery } from '@tanstack/react-query';
import { 
  BarChart3, 
  Clock, 
  HardDrive, 
  FileText, 
  Crown, 
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Users,
  Globe,
  Headphones,
  Zap,
  Activity,
  PieChart,
  Calendar,
  Filter,
  Download
} from 'lucide-react';
import api from '@/lib/api';
import { useScrollAnimation } from '@/hooks/useScrollAnimation';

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
  processingTrend?: {
    daily: Array<{ date: string; count: number }>;
    weekly: Array<{ week: string; count: number }>;
    monthly: Array<{ month: string; count: number }>;
  };
  languageDistribution?: Array<{ language: string; count: number; percentage: number }>;
  fileTypeDistribution?: Array<{ type: string; count: number; percentage: number }>;
}

interface QuotaData {
  tier: string;
  limits: {
    maxVideosPerMonth: number;
    maxDurationPerVideo: number;
    maxAudiosPerMonth: number;
    maxDurationPerAudio: number;
    customModel: boolean;
  };
  usage: {
    monthlyVideosUsed: number;
    monthlyAudiosUsed: number;
    remainingVideos: number;
    remainingAudios: number;
  };
}

const EnhancedAnalyticsTab = () => {
  const { ref, isVisible } = useScrollAnimation({ threshold: 0.1 });

  const { data, isLoading, error } = useQuery({
    queryKey: ['analytics-summary'],
    queryFn: async () => {
      const response = await api.get('/api/analytics/summary');
      return response.data as AnalyticsData;
    },
    refetchInterval: 30000,
  });

  const { data: quotaData } = useQuery({
    queryKey: ['user-quota'],
    queryFn: async () => {
      const response = await api.get('/api/quota/usage-limits');
      return response.data as QuotaData;
    },
    refetchInterval: 60000,
  });

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  };

  const calculateUsagePercentage = (used: number, total: number) => {
    if (total === 999999) return 0; // Unlimited
    return Math.round((used / total) * 100);
  };

  const getUsageColor = (percentage: number) => {
    if (percentage >= 90) return 'text-red-400';
    if (percentage >= 70) return 'text-yellow-400';
    return 'text-green-400';
  };

  const getProgressColor = (percentage: number) => {
    if (percentage >= 90) return 'bg-red-500';
    if (percentage >= 70) return 'bg-yellow-500';
    return 'bg-gradient-to-r from-electric-amethyst to-cyber-teal';
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-glow-amethyst">Analytics Overview</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="dashboard-card animate-pulse">
              <div className="h-4 bg-muted rounded w-3/4 mb-4"></div>
              <div className="h-8 bg-muted rounded w-1/2"></div>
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
          <h2 className="text-2xl font-bold text-glow-amethyst">Analytics Overview</h2>
        </div>
        <div className="dashboard-card border-destructive/30 bg-destructive/10">
          <div className="flex items-center space-x-3 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            <span>Failed to load analytics data</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={ref} className={`space-y-6 ${isVisible ? 'animate-fade-in-up' : 'opacity-0'}`}>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <h2 className="text-2xl font-bold text-glow-amethyst">Analytics Overview</h2>
        <div className="flex items-center space-x-4">
          <button className="px-4 py-2 bg-glassmorphism border border-electric-amethyst/20 rounded-lg hover:bg-electric-amethyst/10 transition-colors flex items-center space-x-2">
            <Calendar className="h-4 w-4" />
            <span>Last 30 Days</span>
          </button>
          <button className="px-4 py-2 bg-glassmorphism border border-electric-amethyst/20 rounded-lg hover:bg-electric-amethyst/10 transition-colors flex items-center space-x-2">
            <Download className="h-4 w-4" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="metric-card">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-electric-amethyst to-cyber-teal rounded-xl flex items-center justify-center">
              <BarChart3 className="h-6 w-6 text-white" />
            </div>
            <div className="flex items-center text-green-400 text-sm">
              <TrendingUp className="h-4 w-4 mr-1" />
              <span>+12%</span>
            </div>
          </div>
          <div>
            <p className="text-sm text-off-white/70 mb-1">Total Media Files</p>
            <p className="text-3xl font-bold text-gradient">{data?.totalCompletedTasks || 0}</p>
            <p className="text-xs text-off-white/50 mt-1">Processed successfully</p>
          </div>
        </div>

        <div className="metric-card">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-cyber-teal to-electric-amethyst rounded-xl flex items-center justify-center">
              <Clock className="h-6 w-6 text-white" />
            </div>
            <div className="flex items-center text-green-400 text-sm">
              <TrendingUp className="h-4 w-4 mr-1" />
              <span>+8%</span>
            </div>
          </div>
          <div>
            <p className="text-sm text-off-white/70 mb-1">Total Duration</p>
            <p className="text-3xl font-bold text-gradient">{data?.totalDurationFormatted || '0s'}</p>
            <p className="text-xs text-off-white/50 mt-1">Content processed</p>
          </div>
        </div>

        <div className="metric-card">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-electric-amethyst to-cyber-teal rounded-xl flex items-center justify-center">
              <HardDrive className="h-6 w-6 text-white" />
            </div>
            <div className="flex items-center text-yellow-400 text-sm">
              <TrendingDown className="h-4 w-4 mr-1" />
              <span>-3%</span>
            </div>
          </div>
          <div>
            <p className="text-sm text-off-white/70 mb-1">Total File Size</p>
            <p className="text-3xl font-bold text-gradient">{formatFileSize(data?.totalFileSize || 0)}</p>
            <p className="text-xs text-off-white/50 mt-1">Storage used</p>
          </div>
        </div>

        <div className="metric-card">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-cyber-teal to-electric-amethyst rounded-xl flex items-center justify-center">
              <FileText className="h-6 w-6 text-white" />
            </div>
            <div className="flex items-center text-green-400 text-sm">
              <TrendingUp className="h-4 w-4 mr-1" />
              <span>+15%</span>
            </div>
          </div>
          <div>
            <p className="text-sm text-off-white/70 mb-1">Total Artifacts</p>
            <p className="text-3xl font-bold text-gradient">{data?.totalArtifacts || 0}</p>
            <p className="text-xs text-off-white/50 mt-1">Generated outputs</p>
          </div>
        </div>
      </div>

      {/* Usage & Quota Information */}
      {quotaData && (
        <div className="dashboard-card">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-bold text-glow-amethyst flex items-center">
              <Crown className="h-5 w-5 mr-2" />
              Plan Usage & Limits
            </h3>
            <span className="px-3 py-1 bg-electric-amethyst/20 text-electric-amethyst rounded-full text-sm font-semibold">
              {quotaData.tier}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Videos Usage */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <BarChart3 className="h-5 w-5 text-electric-amethyst" />
                  <span className="font-medium">Monthly Videos</span>
                </div>
                <span className={`font-bold ${getUsageColor(calculateUsagePercentage(quotaData.usage.monthlyVideosUsed, quotaData.limits.maxVideosPerMonth))}`}>
                  {quotaData.usage.monthlyVideosUsed} / {quotaData.limits.maxVideosPerMonth === 999999 ? '∞' : quotaData.limits.maxVideosPerMonth}
                </span>
              </div>
              <div className="w-full bg-glassmorphism rounded-full h-3">
                <div
                  className={`h-3 rounded-full transition-all duration-500 ${getProgressColor(calculateUsagePercentage(quotaData.usage.monthlyVideosUsed, quotaData.limits.maxVideosPerMonth))}`}
                  style={{ width: `${Math.min(calculateUsagePercentage(quotaData.usage.monthlyVideosUsed, quotaData.limits.maxVideosPerMonth), 100)}%` }}
                ></div>
              </div>
              <p className="text-xs text-off-white/50">
                {quotaData.usage.remainingVideos} remaining this month
              </p>
            </div>

            {/* Audio Usage */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Headphones className="h-5 w-5 text-cyber-teal" />
                  <span className="font-medium">Monthly Audio</span>
                </div>
                <span className={`font-bold ${getUsageColor(calculateUsagePercentage(quotaData.usage.monthlyAudiosUsed, quotaData.limits.maxAudiosPerMonth))}`}>
                  {quotaData.usage.monthlyAudiosUsed} / {quotaData.limits.maxAudiosPerMonth === 999999 ? '∞' : quotaData.limits.maxAudiosPerMonth}
                </span>
              </div>
              <div className="w-full bg-glassmorphism rounded-full h-3">
                <div
                  className={`h-3 rounded-full transition-all duration-500 ${getProgressColor(calculateUsagePercentage(quotaData.usage.monthlyAudiosUsed, quotaData.limits.maxAudiosPerMonth))}`}
                  style={{ width: `${Math.min(calculateUsagePercentage(quotaData.usage.monthlyAudiosUsed, quotaData.limits.maxAudiosPerMonth), 100)}%` }}
                ></div>
              </div>
              <p className="text-xs text-off-white/50">
                {quotaData.usage.remainingAudios} remaining this month
              </p>
            </div>
          </div>

          {/* Duration Limits */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6 pt-6 border-t border-electric-amethyst/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Clock className="h-5 w-5 text-electric-amethyst" />
                <span className="font-medium">Max Video Duration</span>
              </div>
              <span className="font-bold text-gradient">
                {Math.floor(quotaData.limits.maxDurationPerVideo / 60)} min
              </span>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Clock className="h-5 w-5 text-cyber-teal" />
                <span className="font-medium">Max Audio Duration</span>
              </div>
              <span className="font-bold text-gradient">
                {Math.floor(quotaData.limits.maxDurationPerAudio / 60)} min
              </span>
            </div>
          </div>

          {/* Plan Features */}
          <div className="mt-6 pt-6 border-t border-electric-amethyst/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Zap className="h-5 w-5 text-electric-amethyst" />
                <div>
                  <p className="font-medium">Advanced Features</p>
                  <p className="text-xs text-off-white/50">
                    {quotaData.limits.customModel ? 'Custom Models Available' : 'Standard Models Only'}
                  </p>
                </div>
              </div>
              <div className={`px-3 py-1 rounded-full text-xs font-semibold ${
                quotaData.limits.customModel 
                  ? 'bg-green-500/20 text-green-400' 
                  : 'bg-yellow-500/20 text-yellow-400'
              }`}>
                {quotaData.limits.customModel ? 'Enabled' : 'Upgrade Required'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Performance Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="dashboard-card">
          <div className="flex items-center space-x-3 mb-4">
            <Activity className="h-5 w-5 text-electric-amethyst" />
            <h4 className="font-semibold">Performance</h4>
          </div>
          <div className="space-y-3">
            <div>
              <p className="text-xs text-off-white/70">Avg. Processing Time</p>
              <p className="text-lg font-bold text-gradient">
                {formatDuration(data?.averageTaskDuration || 0)}
              </p>
            </div>
            <div>
              <p className="text-xs text-off-white/70">Avg. File Size</p>
              <p className="text-lg font-bold text-gradient">
                {formatFileSize(data?.averageFileSize || 0)}
              </p>
            </div>
          </div>
        </div>

        <div className="dashboard-card">
          <div className="flex items-center space-x-3 mb-4">
            <PieChart className="h-5 w-5 text-cyber-teal" />
            <h4 className="font-semibold">Storage Breakdown</h4>
          </div>
          <div className="space-y-3">
            <div>
              <p className="text-xs text-off-white/70">Video Files</p>
              <p className="text-lg font-bold text-gradient">
                {formatFileSize(data?.totalVideoFileSize || 0)}
              </p>
            </div>
            <div>
              <p className="text-xs text-off-white/70">Artifacts</p>
              <p className="text-lg font-bold text-gradient">
                {formatFileSize(data?.totalArtifactFileSize || 0)}
              </p>
            </div>
          </div>
        </div>

        <div className="dashboard-card">
          <div className="flex items-center space-x-3 mb-4">
            <Globe className="h-5 w-5 text-electric-amethyst" />
            <h4 className="font-semibold">Global Reach</h4>
          </div>
          <div className="space-y-3">
            <div>
              <p className="text-xs text-off-white/70">Languages Supported</p>
              <p className="text-lg font-bold text-gradient">50+</p>
            </div>
            <div>
              <p className="text-xs text-off-white/70">Accuracy Rate</p>
              <p className="text-lg font-bold text-gradient">99.9%</p>
            </div>
          </div>
        </div>
      </div>

      {/* Alerts */}
      {(quotaData?.usage.remainingVideos === 0 || quotaData?.usage.remainingAudios === 0) && (
        <div className="dashboard-card border-destructive/30 bg-destructive/10">
          <div className="flex items-center space-x-3">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            <div>
              <p className="font-semibold text-destructive">Usage Limit Reached</p>
              <p className="text-sm text-destructive/80">
                You've reached your monthly limit. Upgrade your plan to continue processing media files.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EnhancedAnalyticsTab;