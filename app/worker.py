#!/usr/bin/env python3

import asyncio
import json
import os
import redis
import signal
import sys
import traceback
from typing import Dict, Any

from models import ProcessVideoRequest
from video_processor import VideoProcessor
from callback import CallbackService
from artifacts import ArtifactService


class ProcessingWorker:
    """Redis-based worker for video processing jobs"""
    
    def __init__(self):
        # Redis connection
        self.redis_client = redis.Redis(
            host=os.getenv('REDIS_HOST', 'localhost'),
            port=int(os.getenv('REDIS_PORT', '6379')),
            password=os.getenv('REDIS_PASSWORD'),
            decode_responses=True
        )
        
        # Processing services
        self.callback_service = CallbackService()
        self.artifact_service = ArtifactService()
        self.video_processor = VideoProcessor(self.callback_service, self.artifact_service)
        
        # Worker state
        self.running = True
        self.queue_name = "bull:video processing:waiting"  # Bull.js waiting queue
        
    def setup_signal_handlers(self):
        """Setup graceful shutdown handlers"""
        def signal_handler(signum, frame):
            print(f"\n🛑 Received signal {signum}. Shutting down gracefully...")
            self.running = False
            
        signal.signal(signal.SIGINT, signal_handler)
        signal.signal(signal.SIGTERM, signal_handler)
    
    async def process_job(self, job_data: Dict[str, Any]) -> bool:
        """Process a single video processing job"""
        try:
            print(f"Processing job: {job_data}")
            
            # Convert job data to ProcessVideoRequest
            request = ProcessVideoRequest(
                video_id=job_data['video_id'],
                video_url=job_data['video_url'],
                config=job_data['config']
            )
            
            # Process the video
            await self.video_processor.process_video(request)
            
            print(f"✅ Completed processing for video: {request.video_id}")
            return True
            
        except Exception as e:
            error_msg = f"Job processing failed: {str(e)}"
            print(f"❌ {error_msg}")
            print(traceback.format_exc())
            
            # Try to update error status if we have video_id
            if 'video_id' in job_data:
                try:
                    await self.callback_service.update_error(job_data['video_id'], error_msg)
                except Exception as callback_error:
                    print(f"Failed to update error status: {callback_error}")
            
            return False
    
    def get_job_from_queue(self) -> tuple[Dict[str, Any], str] | None:
        """Get the next job from Redis queue (Bull.js format)"""
        try:
            # Bull.js uses different queue management - check for available jobs
            # First, try to get a job ID from the waiting list
            waiting_queue = f"bull:video processing:waiting"
            job_id = self.redis_client.rpop(waiting_queue)
            
            if not job_id:
                # If no waiting jobs, check for jobs that might be stuck
                # Get all job IDs and check their status
                job_id_counter = self.redis_client.get("bull:video processing:id")
                if job_id_counter:
                    current_id = int(job_id_counter)
                    # Check the last few jobs to see if any are pending
                    for check_id in range(max(1, current_id - 5), current_id + 1):
                        job_key = f"bull:video processing:{check_id}"
                        if self.redis_client.exists(job_key):
                            job_data = self.redis_client.hgetall(job_key)
                            # If job exists but not in any processing state, process it
                            if job_data and 'data' in job_data:
                                # Check if job is not in active or completed sets
                                active_jobs = self.redis_client.smembers("bull:video processing:active")
                                completed_jobs = self.redis_client.smembers("bull:video processing:completed")
                                failed_jobs = self.redis_client.smembers("bull:video processing:failed")
                                
                                job_id_str = str(check_id)
                                if (job_id_str not in active_jobs and 
                                    job_id_str not in completed_jobs and 
                                    job_id_str not in failed_jobs):
                                    job_id = job_id_str
                                    print(f"📝 Found unprocessed job: {job_id}")
                                    break
            
            if not job_id:
                return None
            
            print(f"📝 Got job ID from queue: {job_id}")
            
            # Get job data from Redis hash
            job_key = f"bull:video processing:{job_id}"
            job_data = self.redis_client.hgetall(job_key)
            
            if not job_data:
                print(f"⚠️  Job data not found for ID: {job_id}")
                return None
            
            # Parse the job data (Bull.js stores it in 'data' field as JSON)
            if 'data' in job_data:
                parsed_data = json.loads(job_data['data'])
                print(f"📋 Parsed job data: {parsed_data}")
                
                # Mark job as active
                self.redis_client.sadd("bull:video processing:active", job_id)
                
                return parsed_data, job_id
            
            print(f"⚠️  No data field in job: {job_id}")
            return None
            
        except json.JSONDecodeError as e:
            print(f"❌ Failed to parse job data: {e}")
            return None
        except redis.RedisError as e:
            print(f"❌ Redis error: {e}")
            return None
        except Exception as e:
            print(f"❌ Unexpected error getting job: {e}")
            return None
    
    async def run(self):
        """Main worker loop"""
        print("🚀 Starting Python processing worker...")
        print(f"📡 Connected to Redis: {os.getenv('REDIS_HOST', 'localhost')}:{os.getenv('REDIS_PORT', '6379')}")
        print(f"🎯 Listening on queue: {self.queue_name}")
        
        # Test Redis connection
        try:
            self.redis_client.ping()
            print("✅ Redis connection successful")
        except Exception as e:
            print(f"❌ Redis connection failed: {e}")
            return
        
        while self.running:
            try:
                # Get job from queue
                job_result = self.get_job_from_queue()
                
                if job_result:
                    job_data, job_id = job_result
                    print(f"🎬 Processing job {job_id} for video: {job_data.get('video_id')}")
                    
                    # Process the job
                    success = await self.process_job(job_data)
                    
                    if success:
                        # Mark job as completed and remove from active
                        self.redis_client.srem("bull:video processing:active", job_id)
                        self.redis_client.sadd("bull:video processing:completed", job_id)
                        print(f"✅ Job {job_id} completed successfully")
                        print("🔄 Waiting for next job...")
                    else:
                        # Mark job as failed and remove from active
                        self.redis_client.srem("bull:video processing:active", job_id)
                        self.redis_client.sadd("bull:video processing:failed", job_id)
                        print(f"❌ Job {job_id} failed but worker continuing...")
                else:
                    # No jobs available, sleep briefly
                    await asyncio.sleep(1)
                    
            except Exception as e:
                print(f"❌ Worker error: {e}")
                print(traceback.format_exc())
                await asyncio.sleep(5)  # Wait before retrying
        
        print("🛑 Worker stopped")


async def main():
    """Main entry point"""
    worker = ProcessingWorker()
    worker.setup_signal_handlers()
    
    try:
        await worker.run()
    except KeyboardInterrupt:
        print("\n🛑 Worker interrupted")
    except Exception as e:
        print(f"❌ Worker failed: {e}")
        traceback.print_exc()
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())