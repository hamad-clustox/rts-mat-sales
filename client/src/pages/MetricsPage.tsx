import { useState, useEffect } from 'react';
import { metricsApi } from '../lib/api';
import type { CurrentMetrics, MetricsReport, CategoryApprovalRates } from '../types/api';

export default function MetricsPage() {
  const [currentMetrics, setCurrentMetrics] = useState<CurrentMetrics | null>(null);
  const [categoryBreakdown, setCategoryBreakdown] = useState<CategoryApprovalRates[]>([]);
  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
  });
  const [report, setReport] = useState<MetricsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadMetrics();
  }, []);

  useEffect(() => {
    if (dateRange.startDate && dateRange.endDate) {
      loadReport();
    }
  }, [dateRange]);

  const loadMetrics = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [metrics, breakdown] = await Promise.all([
        metricsApi.getCurrentMetrics(),
        metricsApi.getCategoryBreakdown(),
      ]);
      
      setCurrentMetrics(metrics);
      setCategoryBreakdown(breakdown);
    } catch (err) {
      console.error('Error loading metrics:', err);
      setError('Failed to load metrics. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const loadReport = async () => {
    try {
      const reportData = await metricsApi.getMetricsReport(
        dateRange.startDate,
        dateRange.endDate
      );
      setReport(reportData);
    } catch (err) {
      console.error('Error loading report:', err);
    }
  };

  const formatCategoryName = (category: string): string => {
    return category
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const formatPercentage = (value: number): string => {
    return `${(value * 100).toFixed(1)}%`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-600">Loading metrics...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-800">{error}</p>
        <button
          onClick={loadMetrics}
          className="mt-2 text-red-600 hover:text-red-800 underline"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Metrics Dashboard</h1>

      {/* Date Range Selector */}
      <div className="bg-white rounded-lg shadow p-4 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Date Range</h2>
        <div className="flex gap-4 items-end">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={dateRange.startDate}
              onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
              className="border border-gray-300 rounded-md px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              End Date
            </label>
            <input
              type="date"
              value={dateRange.endDate}
              onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
              className="border border-gray-300 rounded-md px-3 py-2"
            />
          </div>
        </div>
      </div>

      {/* Current Metrics Overview */}
      {currentMetrics && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <MetricCard
            title="Pending Drafts"
            value={currentMetrics.pendingDrafts}
            icon="📝"
          />
          <MetricCard
            title="Total Drafts Generated"
            value={currentMetrics.totalDraftsGenerated}
            icon="📊"
          />
          <MetricCard
            title="Approval Rate"
            value={formatPercentage(currentMetrics.approvalRate)}
            icon="✅"
          />
          <MetricCard
            title="Auto-Sent Emails"
            value={currentMetrics.autoSentCount}
            icon="🚀"
          />
        </div>
      )}

      {/* Report Metrics */}
      {report && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <MetricCard
            title="Emails Processed"
            value={report.totalEmailsProcessed}
            icon="📧"
          />
          <MetricCard
            title="Time Saved"
            value={`${report.timeSaved.estimatedHours.toFixed(1)} hrs`}
            icon="⏱️"
          />
          <MetricCard
            title="Avg Response Time"
            value={`${(report.responses.avgResponseTime / 1000).toFixed(1)}s`}
            icon="⚡"
          />
        </div>
      )}

      {/* Category Breakdown Chart */}
      {categoryBreakdown.length > 0 && (
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Approval Rates by Category
          </h2>
          <div className="space-y-4">
            {categoryBreakdown.map((category) => (
              <CategoryBar
                key={category.category}
                category={formatCategoryName(category.category)}
                approvalRate={category.approvalRate}
                total={category.total}
                approved={category.approved}
                edited={category.edited}
                rejected={category.rejected}
              />
            ))}
          </div>
        </div>
      )}

      {/* Categorization Accuracy */}
      {report && (
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Email Categorization
          </h2>
          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-gray-700">
                Categorization Accuracy
              </span>
              <span className="text-sm font-semibold text-gray-900">
                {formatPercentage(report.categorization.accuracy)}
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-green-500 h-2 rounded-full"
                style={{ width: `${report.categorization.accuracy * 100}%` }}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-4">
            {Object.entries(report.categorization.byCategory).map(([category, count]) => (
              <div key={category} className="border border-gray-200 rounded-lg p-3">
                <div className="text-sm text-gray-600">{formatCategoryName(category)}</div>
                <div className="text-2xl font-bold text-gray-900">{count}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Response Performance */}
      {report && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Response Performance
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-2">
                Response Generation
              </h3>
              <div className="space-y-2">
                <StatRow
                  label="Total Generated"
                  value={report.responses.totalGenerated}
                />
                <StatRow
                  label="Approval Rate"
                  value={formatPercentage(report.responses.approvalRate)}
                />
                <StatRow
                  label="Auto-Sent"
                  value={report.responses.autoSentCount}
                />
              </div>
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-2">
                Time Savings
              </h3>
              <div className="space-y-2">
                <StatRow
                  label="Emails Automated"
                  value={report.timeSaved.emailsAutomated}
                />
                <StatRow
                  label="Hours Saved"
                  value={`${report.timeSaved.estimatedHours.toFixed(1)} hrs`}
                />
                <StatRow
                  label="Avg per Email"
                  value={`${(report.timeSaved.estimatedHours * 60 / report.timeSaved.emailsAutomated).toFixed(1)} min`}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Metric Card Component
function MetricCard({ title, value, icon }: { title: string; value: string | number; icon: string }) {
  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600 mb-1">{title}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
        </div>
        <div className="text-4xl">{icon}</div>
      </div>
    </div>
  );
}

// Category Bar Component
function CategoryBar({
  category,
  approvalRate,
  total,
  approved,
  edited,
  rejected,
}: {
  category: string;
  approvalRate: number;
  total: number;
  approved: number;
  edited: number;
  rejected: number;
}) {
  const approvedPercent = total > 0 ? (approved / total) * 100 : 0;
  const editedPercent = total > 0 ? (edited / total) * 100 : 0;
  const rejectedPercent = total > 0 ? (rejected / total) * 100 : 0;

  return (
    <div>
      <div className="flex justify-between items-center mb-2">
        <span className="text-sm font-medium text-gray-700">{category}</span>
        <span className="text-sm text-gray-600">
          {(approvalRate * 100).toFixed(1)}% ({total} total)
        </span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-6 flex overflow-hidden">
        {approvedPercent > 0 && (
          <div
            className="bg-green-500 flex items-center justify-center text-xs text-white"
            style={{ width: `${approvedPercent}%` }}
            title={`Approved: ${approved}`}
          >
            {approvedPercent > 10 && approved}
          </div>
        )}
        {editedPercent > 0 && (
          <div
            className="bg-blue-500 flex items-center justify-center text-xs text-white"
            style={{ width: `${editedPercent}%` }}
            title={`Edited: ${edited}`}
          >
            {editedPercent > 10 && edited}
          </div>
        )}
        {rejectedPercent > 0 && (
          <div
            className="bg-red-500 flex items-center justify-center text-xs text-white"
            style={{ width: `${rejectedPercent}%` }}
            title={`Rejected: ${rejected}`}
          >
            {rejectedPercent > 10 && rejected}
          </div>
        )}
      </div>
      <div className="flex gap-4 mt-1 text-xs text-gray-600">
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 bg-green-500 rounded"></span>
          Approved: {approved}
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 bg-blue-500 rounded"></span>
          Edited: {edited}
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 bg-red-500 rounded"></span>
          Rejected: {rejected}
        </span>
      </div>
    </div>
  );
}

// Stat Row Component
function StatRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-gray-100">
      <span className="text-sm text-gray-600">{label}</span>
      <span className="text-sm font-semibold text-gray-900">{value}</span>
    </div>
  );
}
