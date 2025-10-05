import axios, { AxiosResponse } from 'axios';
import { env } from '../config/env.js';
import { ProcessingConfigInternal } from '../types/video.js';
import { IProcessingService, ProcessingRequest, ProcessingResponse } from './processingService.js';

export interface RunPodRequest {
  input: {
    video_id: string;
    video_url: string;
    config: ProcessingConfigInternal;
  };
  options?: {
    headers?: Record<string, string>;
    timeout?: number;
  };
}

export interface RunPodResponse {
  id: string;
  status: string;
  output?: any;
  error?: string;
}

export class RunPodService implements IProcessingService {
  private readonly apiKey: string;
  private readonly endpointUrl: string;

  constructor() {
    this.apiKey = env.RUNPOD_API_KEY;
    this.endpointUrl = env.RUNPOD_ENDPOINT_URL;
  }

  async processVideo(request: ProcessingRequest | RunPodRequest): Promise<ProcessingResponse> {
    try {
      // Convert ProcessingRequest to RunPodRequest format if needed
      const runpodRequest: RunPodRequest = 'input' in request ? request as RunPodRequest : {
        input: {
          video_id: request.video_id,
          video_url: request.video_url,
          config: request.config
        },
        options: {
          headers: {
            'X-Internal-API-Key': env.INTERNAL_API_KEY
          },
          timeout: 60000 // 60s timeout for the initial call
        }
      };

      const response: AxiosResponse<RunPodResponse> = await axios.post(
        this.endpointUrl,
        runpodRequest,
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
            ...runpodRequest.options?.headers,
          },
          timeout: runpodRequest.options?.timeout || 30000, // Use request timeout or default to 30 seconds
        }
      );

      console.log(`RunPod request sent for video: ${runpodRequest.input.video_id}`);
      console.log(`RunPod response status: ${response.data.status}`);

      return response.data;
    } catch (error) {
      const videoId = 'input' in request ? request.input.video_id : request.video_id;
      console.error(`RunPod API error for video ${videoId}:`, error);

      if (axios.isAxiosError(error)) {
        throw new Error(
          `RunPod API request failed: ${error.response?.data?.error || error.message}`
        );
      }

      throw new Error(`RunPod service error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async getJobStatus(jobId: string): Promise<ProcessingResponse> {
    try {
      const response: AxiosResponse<RunPodResponse> = await axios.get(
        `${this.endpointUrl}/${jobId}`,
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 10000, // 10 seconds timeout for status check
        }
      );

      return response.data;
    } catch (error) {
      console.error(`RunPod status check error for job ${jobId}:`, error);

      if (axios.isAxiosError(error)) {
        throw new Error(
          `RunPod status check failed: ${error.response?.data?.error || error.message}`
        );
      }

      throw new Error(`RunPod status check error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  getServiceName(): string {
    return 'RunPodService';
  }
}

export const runpodService = new RunPodService();