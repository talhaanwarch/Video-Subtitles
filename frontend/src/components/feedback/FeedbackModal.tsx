import { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, MessageSquare, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import StarRating from '@/components/ui/star-rating';
import type { FeedbackData, FeedbackQuestion, FeedbackResponse } from '@/types/feedback';
import { useToast } from '@/hooks/use-toast';
import api from '@/lib/api';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoId: string;
  videoTitle: string;
}

const FeedbackModal = ({ isOpen, onClose, videoId, videoTitle }: FeedbackModalProps) => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [feedbackData, setFeedbackData] = useState<FeedbackData>({
    subtitleRating: 0,
    subtitleComment: '',
    translationRating: 0,
    translationComment: '',
    fontRenderingRating: 0,
    fontRenderingComment: '',
    overallRating: 0,
    overallComment: ''
  });

  const feedbackQuestions: FeedbackQuestion[] = [
    {
      id: 'subtitleRating' as keyof FeedbackData,
      question: 'How much are you satisfied with actual subtitle',
      ratingKey: 'subtitleRating' as keyof FeedbackData,
      commentKey: 'subtitleComment' as keyof FeedbackData,
      commentPlaceholder: 'Share your thoughts about the subtitle accuracy and quality...'
    },
    {
      id: 'translationRating' as keyof FeedbackData,
      question: 'How much are you satisfied with translated subtitles',
      ratingKey: 'translationRating' as keyof FeedbackData,
      commentKey: 'translationComment' as keyof FeedbackData,
      commentPlaceholder: 'Tell us about the translation quality and accuracy...'
    },
    {
      id: 'fontRenderingRating' as keyof FeedbackData,
      question: 'How much are you satisfied with font rendering on video',
      ratingKey: 'fontRenderingRating' as keyof FeedbackData,
      commentKey: 'fontRenderingComment' as keyof FeedbackData,
      commentPlaceholder: 'You can also provide the font name for your language, we will support that font...'
    },
    {
      id: 'overallRating' as keyof FeedbackData,
      question: 'Overall ',
      ratingKey: 'overallRating' as keyof FeedbackData,
      commentKey: 'overallComment' as keyof FeedbackData,
      commentPlaceholder: 'Share your overall experience with our service...'
    }
  ];

  const handleRatingChange = (key: keyof FeedbackData, value: number) => {
    setFeedbackData(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleCommentChange = (key: keyof FeedbackData, value: string) => {
    setFeedbackData(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const validateForm = (): boolean => {
    const requiredRatings = [
      'subtitleRating',
      'translationRating',
      'fontRenderingRating',
      'overallRating'
    ] as const;

    for (const rating of requiredRatings) {
      if (feedbackData[rating] < 1 || feedbackData[rating] > 5) {
        toast({
          title: "Validation Error",
          description: "Please provide a rating for all questions",
          variant: "destructive"
        });
        return false;
      }
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const response = await api.post<FeedbackResponse>(`/api/feedback/video/${videoId}`, feedbackData);
      
      toast({
        title: "Success!",
        description: "Your feedback has been submitted successfully. Thank you!",
      });
      
      onClose();
      // Reset form
      setFeedbackData({
        subtitleRating: 0,
        subtitleComment: '',
        translationRating: 0,
        translationComment: '',
        fontRenderingRating: 0,
        fontRenderingComment: '',
        overallRating: 0,
        overallComment: ''
      });
    } catch (error: any) {
      console.error('Feedback submission error:', error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to submit feedback. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) {
    console.log('FeedbackModal not rendering because isOpen is false');
    return null;
  }

  console.log('FeedbackModal rendering with:', { isOpen, videoId, videoTitle });
  
  const modalContent = (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
      <div className="bg-gray-900/95 backdrop-blur-md border border-electric-amethyst/20 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto z-[10000] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-electric-amethyst/20">
          <div className="flex items-center space-x-3">
            <MessageSquare className="h-6 w-6 text-electric-amethyst" />
            <h2 className="text-xl font-semibold text-white">Video Feedback</h2>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-gray-300 hover:text-white hover:bg-electric-amethyst/10"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Video Info */}
        <div className="px-6 py-4 border-b border-electric-amethyst/20">
          <p className="text-sm text-gray-400">Video:</p>
          <p className="text-white font-medium truncate" title={videoTitle}>
            {videoTitle}
          </p>
        </div>

        {/* Feedback Form */}
        <div className="p-6 space-y-6">
          {feedbackQuestions.map((question) => (
            <div key={question.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-white font-medium">
                  {question.question}
                </label>
                <span className="text-xs text-gray-500">
                  {(feedbackData[question.ratingKey as keyof FeedbackData] as number) > 0
                    ? `${feedbackData[question.ratingKey as keyof FeedbackData]}/5`
                    : 'Required'}
                </span>
              </div>
              
              <StarRating
                value={feedbackData[question.ratingKey as keyof FeedbackData] as number}
                onChange={(value) => handleRatingChange(question.ratingKey, value)}
                size="md"
                className="mb-3"
              />
              
              <Textarea
                value={feedbackData[question.commentKey as keyof FeedbackData] as string}
                onChange={(e) => handleCommentChange(question.commentKey, e.target.value)}
                placeholder={question.commentPlaceholder}
                className="bg-gray-800/50 border border-electric-amethyst/30 text-white placeholder-gray-400 resize-none focus:border-electric-amethyst/50 focus:outline-none focus:ring-2 focus:ring-electric-amethyst/20"
                rows={3}
              />
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-electric-amethyst/20">
          <p className="text-xs text-gray-500">
            Your feedback helps us improve our service
          </p>
          <div className="flex items-center space-x-3">
            <Button
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="border-electric-amethyst/30 text-white hover:bg-electric-amethyst/10"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="bg-gradient-to-r from-electric-amethyst to-cyber-teal text-white hover:from-electric-amethyst/90 hover:to-cyber-teal/90"
            >
              {isSubmitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Submit Feedback
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};

export default FeedbackModal;