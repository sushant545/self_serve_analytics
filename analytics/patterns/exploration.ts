/**
 * Exploration Pattern
 * 
 * Handles raw data exploration queries.
 * Examples: "Show me some data", "Sample 10 rows"
 */

import {
    AnalyticsPlan,
    SchemaContext
} from '../plans/analyticsPlan'
import { Intent } from '@/lib/zodSchemas'

/**
 * Build exploration pattern from intent.
 * 
 * Exploration queries:
 * - No aggregation
 * - Select all columns (or specified subset)
 * - Apply filters if specified
 * - Apply limit
 */
export function buildExplorationPattern(
    intent: Intent,
    context: SchemaContext
): Partial<AnalyticsPlan> {
    const { limit = 100, filters = [] } = intent

    return {
        question_type: 'exploration',
        measures: [], // No aggregation
        dimensions: [], // No grouping
        filters: filters.map(f => ({
            column: f.column,
            operator: f.operator,
            value: f.value
        })),
        order_by: [],
        limit: Math.min(limit, 1000), // Cap at 1000 for exploration
        visualization_hint: 'table',
        semantic_description: `Raw data sample (${limit} rows)`
    }
}

/**
 * Validate exploration pattern - minimal requirements.
 */
export function validateExplorationPattern(plan: Partial<AnalyticsPlan>): string[] {
    const errors: string[] = []

    if (plan.limit && plan.limit > 10000) {
        errors.push('Exploration queries are capped at 10,000 rows')
    }

    return errors
}
