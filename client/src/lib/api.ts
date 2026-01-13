import axios from 'axios';
import type { DraftFilters, DraftsResponse } from '../types/api';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';
const USER_EMAIL = import.meta.env.VITE_USER_EMAIL || 'demo@rts-events.com';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for adding auth tokens if needed
apiClient.interceptors.request.use(
  (config) => {
    // Add auth token here if needed
    // const token = localStorage.getItem('token');
    // if (token) {
    //   config.headers.Authorization = `Bearer ${token}`;
    // }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for handling errors
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Handle common errors here
    if (error.response?.status === 401) {
      // Handle unauthorized
      console.error('Unauthorized access');
    }
    return Promise.reject(error);
  }
);

// API methods
export const emailApi = {
  fetchEmails: async (userId: string, query?: string, maxResults?: number) => {
    const response = await apiClient.post('/emails/fetch', {
      userId,
      query,
      maxResults,
    });
    return response.data;
  },

  getQueueStats: async () => {
    const response = await apiClient.get('/emails/queue-stats');
    return response.data;
  },
};

export const draftApi = {
  getDrafts: async (filters?: DraftFilters): Promise<DraftsResponse> => {
    const response = await apiClient.get<DraftsResponse>('/drafts', {
      params: filters,
    });
    return response.data;
  },

  approveDraft: async (draftId: string, userId: string) => {
    const response = await apiClient.post(`/drafts/${draftId}/approve`, { userId });
    return response.data;
  },

  editDraft: async (draftId: string, userId: string, body: string) => {
    const response = await apiClient.put(`/drafts/${draftId}/edit`, { userId, body });
    return response.data;
  },

  rejectDraft: async (draftId: string, userId: string, reason: string) => {
    const response = await apiClient.post(`/drafts/${draftId}/reject`, { userId, reason });
    return response.data;
  },

  bulkApproveDrafts: async (draftIds: string[], userId: string) => {
    const response = await apiClient.post('/drafts/bulk-approve', { draftIds, userId });
    return response.data;
  },
};

export const metricsApi = {
  getCurrentMetrics: async () => {
    const response = await apiClient.get('/metrics');
    return response.data;
  },

  getMetricsReport: async (startDate: string, endDate: string) => {
    const response = await apiClient.get('/metrics/report', {
      params: { startDate, endDate },
    });
    return response.data;
  },

  getCategoryBreakdown: async (startDate?: string, endDate?: string) => {
    const response = await apiClient.get('/metrics/category-breakdown', {
      params: { startDate, endDate },
    });
    return response.data;
  },
};

export { USER_EMAIL };
export default apiClient;
