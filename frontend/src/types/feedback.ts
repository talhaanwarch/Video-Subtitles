export interface FeedbackData {
  subtitleRating: number;
  subtitleComment?: string;
  translationRating: number;
  translationComment?: string;
  fontRenderingRating: number;
  fontRenderingComment?: string;
  overallRating: number;
  overallComment?: string;
}

export interface FeedbackResponse {
  success: boolean;
  feedbackId: string;
  message: string;
}

export interface FeedbackQuestion {
  id: keyof FeedbackData;
  question: string;
  ratingKey: keyof FeedbackData;
  commentKey: keyof FeedbackData;
  commentPlaceholder: string;
}

export interface VideoFeedbackInfo {
  videoId: string;
  hasFeedback: boolean;
  feedbackId?: string;
}