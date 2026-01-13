import { useState, useEffect } from 'react';
import type { DraftResponse } from '../types/api';

interface DraftReviewModalProps {
  draft: DraftResponse | null;
  isOpen: boolean;
  onClose: () => void;
  onApprove: (draftId: string) => Promise<void>;
  onEdit: (draftId: string, editedBody: string) => Promise<void>;
  onReject: (draftId: string, reason: string) => Promise<void>;
}

const categoryLabels: Record<string, string> = {
  event_inquiry: 'Event Inquiry',
  booking_confirmation: 'Booking Confirmation',
  technical_question: 'Technical Question',
  participant_query: 'Participant Query',
  vendor_communication: 'Vendor Communication',
  manual_review: 'Manual Review',
};

const categoryColors: Record<string, string> = {
  event_inquiry: 'bg-blue-100 text-blue-800 border-blue-200',
  booking_confirmation: 'bg-green-100 text-green-800 border-green-200',
  technical_question: 'bg-purple-100 text-purple-800 border-purple-200',
  participant_query: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  vendor_communication: 'bg-orange-100 text-orange-800 border-orange-200',
  manual_review: 'bg-gray-100 text-gray-800 border-gray-200',
};

export default function DraftReviewModal({
  draft,
  isOpen,
  onClose,
  onApprove,
  onEdit,
  onReject,
}: DraftReviewModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedBody, setEditedBody] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (draft) {
      setEditedBody(draft.body);
      setIsEditing(false);
      setIsRejecting(false);
      setRejectionReason('');
      setError(null);
    }
  }, [draft]);

  if (!isOpen || !draft) return null;

  const category = draft.email?.category || 'manual_review';
  const confidence = draft.confidence ? Math.round(draft.confidence * 100) : 0;
  const confidenceColor = 
    confidence >= 90 ? 'text-green-600 bg-green-50' : 
    confidence >= 70 ? 'text-yellow-600 bg-yellow-50' : 
    'text-red-600 bg-red-50';

  const handleApprove = async () => {
    try {
      setLoading(true);
      setError(null);
      await onApprove(draft.id);
      onClose();
    } catch (err) {
      console.error('Error approving draft:', err);
      setError('Failed to approve draft. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEdit = async () => {
    if (editedBody.trim() === '') {
      setError('Response body cannot be empty');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await onEdit(draft.id, editedBody);
      onClose();
    } catch (err) {
      console.error('Error editing draft:', err);
      setError('Failed to save edits. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async () => {
    if (rejectionReason.trim() === '') {
      setError('Please provide a reason for rejection');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await onReject(draft.id, rejectionReason);
      onClose();
    } catch (err) {
      console.error('Error rejecting draft:', err);
      setError('Failed to reject draft. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black bg-opacity-50 transition-opacity"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative bg-white rounded-lg shadow-xl max-w-7xl w-full max-h-[90vh] overflow-hidden">
          {/* Header */}
          <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 z-10">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <span className={`px-3 py-1 rounded-full text-sm font-medium border ${categoryColors[category]}`}>
                    {categoryLabels[category]}
                  </span>
                  {draft.confidence !== undefined && (
                    <span className={`px-3 py-1 rounded-full text-sm font-semibold ${confidenceColor}`}>
                      {confidence}% confidence
                    </span>
                  )}
                </div>
                <h2 className="text-xl font-bold text-gray-900">
                  {draft.subject}
                </h2>
                <p className="text-sm text-gray-500 mt-1">
                  Generated: {new Date(draft.generatedAt).toLocaleString()}
                </p>
              </div>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mx-6 mt-4 bg-red-50 border border-red-200 rounded-lg p-3">
              <div className="flex items-center gap-2">
                <svg className="h-5 w-5 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                <p className="text-red-800 text-sm font-medium">{error}</p>
              </div>
            </div>
          )}

          {/* Content - Side by Side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
            {/* Original Email */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <svg className="h-5 w-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                Original Email
              </h3>

              {draft.email && (
                <div className="bg-gray-50 rounded-lg border border-gray-200 p-4 space-y-3">
                  {/* Email Metadata */}
                  <div className="space-y-2 pb-3 border-b border-gray-300">
                    <div className="flex items-start gap-2">
                      <span className="text-sm font-medium text-gray-600 min-w-[60px]">From:</span>
                      <span className="text-sm text-gray-900">{draft.email.fromAddress}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="text-sm font-medium text-gray-600 min-w-[60px]">Subject:</span>
                      <span className="text-sm text-gray-900">{draft.email.subject}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="text-sm font-medium text-gray-600 min-w-[60px]">Received:</span>
                      <span className="text-sm text-gray-900">
                        {new Date(draft.email.receivedAt).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Email Body */}
                  <div>
                    <div className="text-sm font-medium text-gray-600 mb-2">Message:</div>
                    <div className="text-sm text-gray-900 whitespace-pre-wrap bg-white rounded p-3 border border-gray-200 max-h-96 overflow-y-auto">
                      {draft.email.body}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Draft Response */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <svg className="h-5 w-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                Draft Response
                {isEditing && (
                  <span className="text-sm font-normal text-blue-600">(Editing)</span>
                )}
              </h3>

              <div className="bg-blue-50 rounded-lg border border-blue-200 p-4 space-y-3">
                {/* Response Subject */}
                <div>
                  <div className="text-sm font-medium text-gray-600 mb-2">Subject:</div>
                  <div className="text-sm text-gray-900 bg-white rounded p-2 border border-blue-200">
                    {draft.subject}
                  </div>
                </div>

                {/* Response Body */}
                <div>
                  <div className="text-sm font-medium text-gray-600 mb-2">Message:</div>
                  {isEditing ? (
                    <textarea
                      value={editedBody}
                      onChange={(e) => setEditedBody(e.target.value)}
                      className="w-full min-h-[300px] text-sm text-gray-900 bg-white rounded p-3 border border-blue-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-y"
                      placeholder="Edit the response..."
                    />
                  ) : (
                    <div className="text-sm text-gray-900 whitespace-pre-wrap bg-white rounded p-3 border border-blue-200 max-h-96 overflow-y-auto">
                      {draft.body}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Rejection Reason Input */}
          {isRejecting && (
            <div className="px-6 pb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Reason for rejection:
              </label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full min-h-[100px] text-sm text-gray-900 bg-white rounded p-3 border border-gray-300 focus:ring-2 focus:ring-red-500 focus:border-transparent resize-y"
                placeholder="Please explain why this draft is being rejected..."
              />
            </div>
          )}

          {/* Footer Actions */}
          <div className="sticky bottom-0 bg-gray-50 border-t border-gray-200 px-6 py-4">
            <div className="flex items-center justify-between gap-4">
              <button
                onClick={onClose}
                disabled={loading}
                className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>

              <div className="flex items-center gap-3">
                {!isEditing && !isRejecting && (
                  <>
                    <button
                      onClick={() => setIsRejecting(true)}
                      disabled={loading}
                      className="px-4 py-2 text-red-700 bg-white border border-red-300 rounded-md hover:bg-red-50 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Reject
                    </button>
                    <button
                      onClick={() => setIsEditing(true)}
                      disabled={loading}
                      className="px-4 py-2 text-blue-700 bg-white border border-blue-300 rounded-md hover:bg-blue-50 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Edit
                    </button>
                    <button
                      onClick={handleApprove}
                      disabled={loading}
                      className="px-6 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      {loading ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          Approving...
                        </>
                      ) : (
                        <>
                          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          Approve & Send
                        </>
                      )}
                    </button>
                  </>
                )}

                {isEditing && (
                  <>
                    <button
                      onClick={() => {
                        setIsEditing(false);
                        setEditedBody(draft.body);
                      }}
                      disabled={loading}
                      className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Cancel Edit
                    </button>
                    <button
                      onClick={handleSaveEdit}
                      disabled={loading}
                      className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      {loading ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          Saving...
                        </>
                      ) : (
                        <>
                          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          Save & Send
                        </>
                      )}
                    </button>
                  </>
                )}

                {isRejecting && (
                  <>
                    <button
                      onClick={() => {
                        setIsRejecting(false);
                        setRejectionReason('');
                      }}
                      disabled={loading}
                      className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleReject}
                      disabled={loading}
                      className="px-6 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      {loading ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          Rejecting...
                        </>
                      ) : (
                        'Confirm Rejection'
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
