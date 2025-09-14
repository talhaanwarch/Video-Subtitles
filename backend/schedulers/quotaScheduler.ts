import cron from 'node-cron';
import { QuotaService } from '../services/quotaService.js';

/**
 * Initializes the quota reset scheduler
 * Runs monthly quota reset on the 1st of each month at midnight
 */
export function initializeQuotaScheduler(): void {
    cron.schedule('0 0 1 * *', async () => {
        console.log('Running monthly quota reset...');

        const maxRetries = 3;
        let attempt = 0;
        let success = false;

        while (attempt < maxRetries && !success) {
            try {
                await QuotaService.resetMonthlyUsage();
                console.log('Monthly quota reset completed successfully');
                success = true;
            } catch (error) {
                attempt++;
                console.error(`Failed to reset monthly quotas (attempt ${attempt}/${maxRetries}):`, error);

                if (attempt < maxRetries) {
                    // Wait before retrying (exponential backoff)
                    const delayMs = Math.pow(2, attempt) * 1000; // 2s, 4s, 8s
                    console.log(`Retrying in ${delayMs}ms...`);
                    await new Promise(resolve => setTimeout(resolve, delayMs));
                } else {
                    // All retries failed - this should trigger an alert in production
                    console.error('CRITICAL: Monthly quota reset failed after all retries. Manual intervention required.');
                    // TODO: Add alerting mechanism (email, Slack, etc.) for production
                }
            }
        }
    });
}