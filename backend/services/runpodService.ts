import axios, { AxiosResponse } from 'axios';
import { env } from '../config/env.js';
import { ProcessingConfigInternal } from '../types/video.js';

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

export class RunPodService {
  private readonly apiKey: string;
  private readonly endpointUrl: string;

  constructor() {
    this.apiKey = env.RUNPOD_API_KEY;
    this.endpointUrl = env.RUNPOD_ENDPOINT_URL;
  }

  async processVideo(request: RunPodRequest): Promise<RunPodResponse> {
    try {
      const response: AxiosResponse<RunPodResponse> = await axios.post(
        this.endpointUrl,
        request,
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
            ...request.options?.headers,
          },
          timeout: request.options?.timeout || 30000, // Use request timeout or default to 30 seconds
        }
      );

      console.log(`RunPod request sent for video: ${request.input.video_id}`);
      console.log(`RunPod response status: ${response.data.status}`);

      return response.data;
    } catch (error) {
      console.error(`RunPod API error for video ${request.input.video_id}:`, error);

      if (axios.isAxiosError(error)) {
        throw new Error(
          `RunPod API request failed: ${error.response?.data?.error || error.message}`
        );
      }

      throw new Error(`RunPod service error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async getJobStatus(jobId: string): Promise<RunPodResponse> {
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
}

export const runpodService = new RunPodService();