import type { DraftResponse } from '../types/api';

interface DraftCardProps {
  draft: DraftResponse;
  onSelect?: (draftId: string) => void;
  isSelected?: boolean;
  onReview?: (draft: DraftResponse) => void;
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
  event_inquiry: 'bg-blue-100 text-blue-800',
  booking_confirmation: 'bg-green-100 text-green-800',
  technical_question: 'bg-purple-100 text-purple-800',
  participant_query: 'bg-yellow-100 text-yellow-800',
  vendor_communication: 'bg-orange-100 text-orange-800',
  manual_review: 'bg-gray-100 text-gray-800',
};

export default function DraftCard({ draft, onSelect, isSelected, onReview }: DraftCardProps) {
  const category = draft.email?.category || 'manual_review';
  const confidence = draft.confidence ? Math.round(draft.confidence * 100) : 0;
  const confidenceColor = confidence >= 90 ? 'text-green-600' : confidence >= 70 ? 'text-yellow-600' : 'text-red-600';

  const truncateText = (text: string, maxLength: number) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  return (
    <div
      className={`bg-white rounded-lg shadow-sm border-2 p-4 hover:shadow-md transition-shadow ${
        isSelected ? 'border-blue-500' : 'border-gray-200'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className={`px-2 py-1 rounded-full text-xs font-medium ${categoryColors[category]}`}>
              {categoryLabels[category]}
            </span>
            {draft.confidence !== undefined && (
              <span className={`text-xs font-semibold ${confidenceColor}`}>
                {confidence}% confidence
              </span>
            )}
          </div>
          <h3 className="text-sm font-semibold text-gray-900 line-clamp-1">
            {draft.subject}
          </h3>
        </div>
        {onSelect && (
          <input
            type="checkbox"
            checked={isSelected}
            onClick={(e) => e.stopPropagation()}
            onChange={() => onSelect(draft.id)}
            className="mt-1 h-4 w-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
          />
        )}
      </div>

      {/* Email Info */}
      {draft.email && (
        <div className="mb-3 text-sm text-gray-600">
          <div className="flex items-center gap-1">
            <span className="font-medium">From:</span>
            <span className="truncate">{draft.email.fromAddress}</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <span>Received:</span>
            <span>{new Date(draft.email.receivedAt).toLocaleString()}</span>
          </div>
        </div>
      )}

      {/* Original Email Preview */}
      {draft.email && (
        <div className="mb-3 p-2 bg-gray-50 rounded text-xs">
          <div className="font-medium text-gray-700 mb-1">Original Email:</div>
          <div className="text-gray-600 line-clamp-2">
            {truncateText(draft.email.body, 150)}
          </div>
        </div>
      )}

      {/* Draft Response Preview */}
      <div className="p-2 bg-blue-50 rounded text-xs">
        <div className="font-medium text-blue-700 mb-1">Draft Response:</div>
        <div className="text-gray-700 line-clamp-3">
          {truncateText(draft.body, 200)}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
        <span>Generated: {new Date(draft.generatedAt).toLocaleString()}</span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onReview?.(draft);
          }}
          className="text-blue-600 hover:text-blue-800 font-medium"
        >
          Review →
        </button>
      </div>
    </div>
  );
}
