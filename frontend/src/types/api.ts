export type LoginResponse = {
  response: {
    accessToken: string;
    user: { id: string; name: string; email: string; createdAt: string };
  };
};

export type RegisterResponse = {
  response: {
    id: string;
    email: string;
    name: string;
  };
};

export type AnalyticsSummary = {
  totalCompletedTasks: number;
  totalVideoFileSize: number;
  totalArtifactFileSize: number;
  totalFileSize: number;
  totalDuration: number;
  totalDurationFormatted: string;
  averageTaskDuration: number;
  averageFileSize: number;
  totalArtifacts: number;
};

export type Artifact = {
  id: string;
  type: string;
  fileSize: number;
  createdAt?: string;
};

export type VideoItem = {
  id: string;
  title: string;
  fileName: string;
  fileSize?: number;
  mimeType?: string;
  status: 'UPLOADING' | 'UPLOADED' | 'PROCESSING' | 'FAILED' | 'COMPLETED';
  progress: number;
  currentStep?: string | null;
  createdAt: string;
  artifactCount?: number;
  artifacts?: Artifact[];
};

export type PaginatedVideos = {
  videos: VideoItem[];
  pagination: {
    currentPage: number;
    totalPages: number;
    totalCount: number;
    limit: number;
    hasNext: boolean;
    hasPrevious: boolean;
  };
};

// Minimal artifacts page shape returned by GET /api/video/artifacts
export type ArtifactsPage = {
  videos: Array<{
    id: string;
    title: string;
    artifacts: Array<Pick<Artifact, 'id' | 'type'>>;
  }>;
  pagination: {
    currentPage: number;
    totalPages: number;
    totalCount: number;
    limit: number;
    hasNext: boolean;
    hasPrevious: boolean;
  };
};

export type VideoListEntry = Pick<VideoItem,
  'id' | 'title' | 'fileName' | 'status' | 'progress' | 'currentStep' | 'createdAt' | 'artifactCount'
>;

export type VideoListResponse = {
  videos: VideoListEntry[];
};

export type StatusResponse = {
  status: VideoItem['status'];
  progress: number;
  currentStep?: string | null;
  artifacts?: Artifact[];
  errorMessage?: string;
};

export type UploadedVideo = {
  id: string;
  title: string;
  description?: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  duration: number;
  status: VideoItem['status'];
  progress: number;
  currentStep: string | null;
  createdAt: string;
  user: { id: string; name: string | null };
};


