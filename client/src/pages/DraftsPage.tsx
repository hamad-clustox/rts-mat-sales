import { useState, useEffect } from 'react';
import { draftApi, emailApi, USER_EMAIL } from '../lib/api';
import type { DraftResponse, DraftFilters as DraftFiltersType } from '../types/api';
import DraftCard from '../components/DraftCard';
import DraftFilters from '../components/DraftFilters';
import Pagination from '../components/Pagination';
import DraftReviewModal from '../components/DraftReviewModal';
import { useToast } from '../components/ToastContainer';

const ITEMS_PER_PAGE = 20;

export default function DraftsPage() {
  const [drafts, setDrafts] = useState<DraftResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<DraftFiltersType>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [totalDrafts, setTotalDrafts] = useState(0);
  const [selectedDrafts, setSelectedDrafts] = useState<Set<string>>(new Set());
  const [reviewingDraft, setReviewingDraft] = useState<DraftResponse | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showBulkConfirm, setShowBulkConfirm] = useState(false);
  const [fetchingEmails, setFetchingEmails] = useState(false);
  const { showSuccess, showError } = useToast();

  useEffect(() => {
    fetchDrafts();
  }, [filters, currentPage]);

  const fetchDrafts = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const offset = (currentPage - 1) * ITEMS_PER_PAGE;
      const response = await draftApi.getDrafts({
        ...filters,
        limit: ITEMS_PER_PAGE,
        offset,
      });

      setDrafts(response.drafts);
      setTotalDrafts(response.total);
    } catch (err) {
      console.error('Error fetching drafts:', err);
      setError('Failed to load drafts. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (newFilters: DraftFiltersType) => {
    setFilters(newFilters);
    setCurrentPage(1); // Reset to first page when filters change
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectDraft = (draftId: string) => {
    setSelectedDrafts((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(draftId)) {
        newSet.delete(draftId);
      } else {
        newSet.add(draftId);
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    if (selectedDrafts.size === drafts.length) {
      setSelectedDrafts(new Set());
    } else {
      setSelectedDrafts(new Set(drafts.map((d) => d.id)));
    }
  };

  const handleBulkApprove = async () => {
    if (selectedDrafts.size === 0) return;
    setShowBulkConfirm(false);

    try {
      setLoading(true);
      // TODO: Get actual userId from auth context
      const userId = 'demo-user';
      await draftApi.bulkApproveDrafts(Array.from(selectedDrafts), userId);
      
      showSuccess(`Successfully approved ${selectedDrafts.size} draft${selectedDrafts.size > 1 ? 's' : ''}`);
      
      // Refresh the list
      await fetchDrafts();
      setSelectedDrafts(new Set());
    } catch (err) {
      console.error('Error bulk approving drafts:', err);
      showError('Failed to approve drafts. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleReviewDraft = (draft: DraftResponse) => {
    setReviewingDraft(draft);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setReviewingDraft(null);
  };

  const handleApproveDraft = async (draftId: string) => {
    try {
      // Use the authenticated Gmail user email from environment variable
      const userId = USER_EMAIL;
      await draftApi.approveDraft(draftId, userId);
      showSuccess('Draft approved and sent successfully');
      await fetchDrafts();
    } catch (err) {
      console.error('Error approving draft:', err);
      showError('Failed to approve draft. Please try again.');
      throw err; // Re-throw to let modal handle it
    }
  };

  const handleEditDraft = async (draftId: string, editedBody: string) => {
    try {
      // Use the authenticated Gmail user email from environment variable
      const userId = USER_EMAIL;
      await draftApi.editDraft(draftId, userId, editedBody);
      showSuccess('Draft edited and sent successfully');
      await fetchDrafts();
    } catch (err) {
      console.error('Error editing draft:', err);
      showError('Failed to edit draft. Please try again.');
      throw err; // Re-throw to let modal handle it
    }
  };

  const handleRejectDraft = async (draftId: string, reason: string) => {
    try {
      // Use the authenticated Gmail user email from environment variable
      const userId = USER_EMAIL;
      await draftApi.rejectDraft(draftId, userId, reason);
      showSuccess('Draft rejected successfully');
      await fetchDrafts();
    } catch (err) {
      console.error('Error rejecting draft:', err);
      showError('Failed to reject draft. Please try again.');
      throw err; // Re-throw to let modal handle it
    }
  };

  const handleFetchEmails = async () => {
    try {
      setFetchingEmails(true);
      // Use the authenticated Gmail user email from environment variable
      const userId = USER_EMAIL;
      const result = await emailApi.fetchEmails(userId, 'in:inbox is:unread', 10);
      
      showSuccess(
        `Fetched ${result.emailsFetched} email${result.emailsFetched !== 1 ? 's' : ''} and generated ${result.draftsGenerated} draft${result.draftsGenerated !== 1 ? 's' : ''}`
      );
      
      // Refresh the drafts list
      await fetchDrafts();
    } catch (err) {
      console.error('Error fetching emails:', err);
      showError('Failed to fetch emails. Please try again.');
    } finally {
      setFetchingEmails(false);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Pending Drafts</h1>
          <p className="text-gray-600">
            Review and approve AI-generated email responses
          </p>
        </div>
        <button
          onClick={handleFetchEmails}
          disabled={fetchingEmails}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 font-medium transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {fetchingEmails ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              Fetching...
            </>
          ) : (
            <>
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Fetch New Emails
            </>
          )}
        </button>
      </div>

      {/* Filters */}
      <DraftFilters onFilterChange={handleFilterChange} currentFilters={filters} />

      {/* Bulk Actions */}
      {drafts.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedDrafts.size === drafts.length && drafts.length > 0}
                  onChange={handleSelectAll}
                  className="h-4 w-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                />
                <span className="text-sm font-medium text-gray-700">
                  Select All ({selectedDrafts.size} selected)
                </span>
              </label>
            </div>
            {selectedDrafts.size > 0 && (
              <button
                onClick={() => setShowBulkConfirm(true)}
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 font-medium transition-colors flex items-center gap-2"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Bulk Approve ({selectedDrafts.size})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <div className="flex items-center gap-2">
            <svg className="h-5 w-5 text-red-600" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <p className="text-red-800 font-medium">{error}</p>
          </div>
          <button
            onClick={fetchDrafts}
            className="mt-2 text-sm text-red-600 hover:text-red-800 font-medium"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && drafts.length === 0 && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
          <svg
            className="mx-auto h-12 w-12 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
            />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">No pending drafts</h3>
          <p className="mt-1 text-sm text-gray-500">
            {Object.keys(filters).length > 0
              ? 'No drafts match your current filters.'
              : 'All drafts have been reviewed or there are no new emails to process.'}
          </p>
        </div>
      )}

      {/* Drafts Grid */}
      {!loading && !error && drafts.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            {drafts.map((draft) => (
              <DraftCard
                key={draft.id}
                draft={draft}
                onSelect={handleSelectDraft}
                isSelected={selectedDrafts.has(draft.id)}
                onReview={handleReviewDraft}
              />
            ))}
          </div>

          {/* Pagination */}
          <Pagination
            currentPage={currentPage}
            totalItems={totalDrafts}
            itemsPerPage={ITEMS_PER_PAGE}
            onPageChange={handlePageChange}
          />
        </>
      )}

      {/* Draft Review Modal */}
      <DraftReviewModal
        draft={reviewingDraft}
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onApprove={handleApproveDraft}
        onEdit={handleEditDraft}
        onReject={handleRejectDraft}
      />

      {/* Bulk Approve Confirmation Modal */}
      {showBulkConfirm && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div 
            className="fixed inset-0 bg-black bg-opacity-50 transition-opacity"
            onClick={() => setShowBulkConfirm(false)}
          />
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="relative bg-white rounded-lg shadow-xl max-w-md w-full p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                  <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900">
                  Confirm Bulk Approval
                </h3>
              </div>
              <p className="text-gray-600 mb-6">
                Are you sure you want to approve and send {selectedDrafts.size} draft{selectedDrafts.size > 1 ? 's' : ''}? 
                This action cannot be undone.
              </p>
              <div className="flex items-center justify-end gap-3">
                <button
                  onClick={() => setShowBulkConfirm(false)}
                  className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleBulkApprove}
                  className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 font-medium transition-colors"
                >
                  Approve & Send All
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
