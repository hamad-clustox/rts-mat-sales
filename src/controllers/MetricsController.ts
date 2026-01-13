import { Request, Response } from 'express';
import { LearningEngineService } from '../services/LearningEngineService';

/**
 * Metrics Controller
 * Handles metrics and analytics endpoints
 */
export class MetricsController {
  private learningEngine: LearningEngineService;

  constructor() {
    this.learningEngine = new LearningEngineService();
  }

  /**
   * GET /api/metrics
   * Get current metrics and performance data
   */
  async getMetrics(req: Request, res: Response): Promise<void> {
    try {
      const { startDate, endDate } = req.query;

      let metrics;

      if (startDate && endDate) {
        // Get metrics for specific date range
        const start = new Date(startDate as string);
        const end = new Date(endDate as string);
        metrics = await this.learningEngine.generateMetricsReport(start, end);
      } else {
        // Get current real-time metrics
        metrics = await this.learningEngine.getCurrentMetrics();
      }

      res.json(metrics);
    } catch (error) {
      console.error('Error fetching metrics:', error);
      res.status(500).json({
        error: {
          code: 'METRICS_ERROR',
          message: 'Failed to fetch metrics',
          details: error instanceof Error ? error.message : 'Unknown error'
        }
      });
    }
  }

  /**
   * GET /api/metrics/category-breakdown
   * Get approval rates by category
   */
  async getCategoryBreakdown(req: Request, res: Response): Promise<void> {
    try {
      const { startDate, endDate } = req.query;

      const start = startDate ? new Date(startDate as string) : undefined;
      const end = endDate ? new Date(endDate as string) : undefined;

      const categoryRates = await this.learningEngine.getApprovalRatesByCategory(start, end);

      res.json(categoryRates);
    } catch (error) {
      console.error('Error fetching category breakdown:', error);
      res.status(500).json({
        error: {
          code: 'CATEGORY_BREAKDOWN_ERROR',
          message: 'Failed to fetch category breakdown',
          details: error instanceof Error ? error.message : 'Unknown error'
        }
      });
    }
  }

  /**
   * GET /api/metrics/report
   * Generate a comprehensive metrics report for a date range
   */
  async generateReport(req: Request, res: Response): Promise<void> {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        res.status(400).json({
          error: {
            code: 'INVALID_PARAMETERS',
            message: 'startDate and endDate are required'
          }
        });
        return;
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      const report = await this.learningEngine.generateMetricsReport(start, end);

      res.json(report);
    } catch (error) {
      console.error('Error generating report:', error);
      res.status(500).json({
        error: {
          code: 'REPORT_GENERATION_ERROR',
          message: 'Failed to generate report',
          details: error instanceof Error ? error.message : 'Unknown error'
        }
      });
    }
  }
}
