import { Router, Request, Response, NextFunction } from "express";
import { AuthRequest } from "../types/auth.js";
import { authMiddleware } from "../middleware/auth.js";
import prisma from "../lib/prisma.js";

const router = Router();

// Submit feedback for a video
router.post("/video/:videoId", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const authReq = req as AuthRequest;
  try {
    const { videoId } = req.params;

    // Validate video ID
    if (!videoId) {
      return res.status(400).json({ message: "Video ID is required" });
    }
    const {
      subtitleRating,
      subtitleComment,
      translationRating,
      translationComment,
      fontRenderingRating,
      fontRenderingComment,
      overallRating,
      overallComment
    } = req.body;

    // Validate that the video exists and belongs to the user
    const video = await prisma.video.findFirst({
      where: {
        id: videoId,
        userId: authReq.user.id
      }
    });

    if (!video) {
      return res.status(404).json({ message: "Video not found or you don't have permission to access it" });
    }

    // Validate that the video is completed
    if (video.status !== 'COMPLETED') {
      return res.status(400).json({ message: "Feedback can only be submitted for completed videos" });
    }

    // Validate rating values (must be between 1 and 5)
    const ratings = [
      { name: 'subtitleRating', value: subtitleRating },
      { name: 'translationRating', value: translationRating },
      { name: 'fontRenderingRating', value: fontRenderingRating },
      { name: 'overallRating', value: overallRating }
    ];

    for (const rating of ratings) {
      if (typeof rating.value !== 'number' || rating.value < 1 || rating.value > 5) {
        return res.status(400).json({ 
          message: `${rating.name} must be a number between 1 and 5` 
        });
      }
    }

    // Validate comment fields (optional but must be strings if provided)
    const comments = [
      { name: 'subtitleComment', value: subtitleComment },
      { name: 'translationComment', value: translationComment },
      { name: 'fontRenderingComment', value: fontRenderingComment },
      { name: 'overallComment', value: overallComment }
    ];

    for (const comment of comments) {
      if (comment.value !== undefined && comment.value !== null && typeof comment.value !== 'string') {
        return res.status(400).json({ 
          message: `${comment.name} must be a string if provided` 
        });
      }
    }

    // Check if user has already submitted feedback for this video
    const existingFeedback = await prisma.feedback.findFirst({
      where: {
        videoId,
        userId: authReq.user.id
      }
    });

    if (existingFeedback) {
      return res.status(400).json({ 
        message: "You have already submitted feedback for this video" 
      });
    }

    // Create feedback record
    const feedback = await prisma.feedback.create({
      data: {
        videoId,
        userId: authReq.user.id,
        subtitleRating,
        subtitleComment: subtitleComment || null,
        translationRating,
        translationComment: translationComment || null,
        fontRenderingRating,
        fontRenderingComment: fontRenderingComment || null,
        overallRating,
        overallComment: overallComment || null
      }
    });

    console.log(`[Feedback] User ${authReq.user.id} submitted feedback for video ${videoId}`);

    res.status(201).json({
      success: true,
      feedbackId: feedback.id,
      message: "Feedback submitted successfully"
    });

  } catch (error) {
    console.error('Feedback submission error:', error);
    res.status(500).json({ 
      error: "Failed to submit feedback",
      message: "An error occurred while submitting your feedback. Please try again."
    });
  }
});

// Get feedback for a video (for analytics/admin purposes)
router.get("/video/:videoId", authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  const authReq = req as AuthRequest;
  try {
    const { videoId } = req.params;

    // Validate video ID
    if (!videoId) {
      return res.status(400).json({ message: "Video ID is required" });
    }

    // Validate that the video exists and belongs to the user
    const video = await prisma.video.findFirst({
      where: {
        id: videoId,
        userId: authReq.user.id
      }
    });

    if (!video) {
      return res.status(404).json({ message: "Video not found or you don't have permission to access it" });
    }

    // Get all feedback for this video
    const feedbacks = await prisma.feedback.findMany({
      where: {
        videoId
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.json({
      videoId,
      feedbackCount: feedbacks.length,
      feedbacks: feedbacks.map((feedback) => ({
        id: feedback.id,
        subtitleRating: feedback.subtitleRating,
        translationRating: feedback.translationRating,
        fontRenderingRating: feedback.fontRenderingRating,
        overallRating: feedback.overallRating,
        createdAt: feedback.createdAt
      }))
    });

  } catch (error) {
    console.error('Get feedback error:', error);
    res.status(500).json({ 
      error: "Failed to retrieve feedback",
      message: "An error occurred while retrieving feedback. Please try again."
    });
  }
});

export default router;