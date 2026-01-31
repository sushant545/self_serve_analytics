/**
 * KPI Pattern
 * 
 * Handles single-value metric queries.
 * Examples: "What is total revenue?", "How many orders?"
 */

import {
    AnalyticsPlan,
    MeasurePlan,
    SchemaContext
} from '../plans/analyticsPlan'
import { Intent } from '@/lib/zodSchemas'

/**
 * Build KPI pattern from intent.
 * 
 * KPI queries require:
 * - Exactly one measure
 * - No dimensions (single aggregate value)
 * - No ORDER BY
 * - LIMIT 1 (implicit)
 */
export function buildKPIPattern(
    intent: Intent,
    context: SchemaContext
): Partial<AnalyticsPlan> {
    const { target_metric } = intent

    // Resolve measure
    const measureDef = context.measures.find(m =>
        m.name.toLowerCase() === target_metric.toLowerCase()
    )

    let measure: MeasurePlan

    if (measureDef) {
        measure = {
            name: measureDef.name,
            expression: measureDef.expression,
            alias: measureDef.name,
            aggregation: extractAggregation(measureDef.expression),
            format: inferFormat(measureDef.name)
        }
    } else if (target_metric.toLowerCase().includes('count') ||
        target_metric.toLowerCase().includes('number') ||
        target_metric.toLowerCase().includes('how many')) {
        // Count query
        measure = {
            name: 'count',
            expression: 'COUNT(*)',
            alias: 'count',
            aggregation: 'COUNT',
            format: 'integer'
        }
    } else {
        // Default to SUM
        measure = {
            name: target_metric || 'total',
            expression: `SUM(${target_metric || 'amount'})`,
            alias: target_metric || 'total',
            aggregation: 'SUM',
            format: 'number'
        }
    }

    return {
        question_type: 'kpi',
        measures: [measure],
        dimensions: [],
        filters: [],
        order_by: [],
        limit: 1,
        visualization_hint: 'kpi',
        semantic_description: buildKPIDescription(measure)
    }
}

/**
 * Extract aggregation type from SQL expression.
 */
function extractAggregation(expression: string): MeasurePlan['aggregation'] {
    const upper = expression.toUpperCase()
    if (upper.includes('SUM(')) return 'SUM'
    if (upper.includes('AVG(')) return 'AVG'
    if (upper.includes('COUNT(DISTINCT')) return 'COUNT_DISTINCT'
    if (upper.includes('COUNT(')) return 'COUNT'
    if (upper.includes('MIN(')) return 'MIN'
    if (upper.includes('MAX(')) return 'MAX'
    return 'SUM'
}

/**
 * Infer display format from measure name.
 */
function inferFormat(name: string): MeasurePlan['format'] {
    const lower = name.toLowerCase()
    if (lower.includes('revenue') || lower.includes('amount') ||
        lower.includes('price') || lower.includes('cost') ||
        lower.includes('sales') || lower.includes('value')) {
        return 'currency'
    }
    if (lower.includes('rate') || lower.includes('percent') ||
        lower.includes('ratio') || lower.includes('conversion')) {
        return 'percent'
    }
    if (lower.includes('count') || lower.includes('number') ||
        lower.includes('quantity') || lower.includes('total')) {
        return 'integer'
    }
    return 'number'
}

/**
 * Build semantic description for KPI.
 */
function buildKPIDescription(measure: MeasurePlan): string {
    const aggName = measure.aggregation.toLowerCase()
    return `The ${aggName} of ${measure.name} across all data`
}

/**
 * Validate KPI pattern requirements.
 */
export function validateKPIPattern(plan: Partial<AnalyticsPlan>): string[] {
    const errors: string[] = []

    if (!plan.measures || plan.measures.length === 0) {
        errors.push('KPI pattern requires exactly one measure')
    }

    if (plan.measures && plan.measures.length > 1) {
        errors.push('KPI pattern should have only one measure')
    }

    if (plan.dimensions && plan.dimensions.length > 0) {
        errors.push('KPI pattern should not have dimensions (use comparison pattern instead)')
    }

    return errors
}
