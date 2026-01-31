/**
 * Trend Pattern
 * 
 * Handles time-series analysis queries.
 * Examples: "Revenue by month", "Daily active users trend"
 */

import {
    AnalyticsPlan,
    MeasurePlan,
    DimensionPlan,
    OrderByPlan,
    TimeGrain,
    SchemaContext
} from '../plans/analyticsPlan'
import { Intent } from '@/lib/zodSchemas'

/**
 * Build trend pattern from intent.
 * 
 * Trend queries require:
 * - One or more measures (what to track over time)
 * - One temporal dimension (the time axis)
 * - Time grain specification
 * - ORDER BY time ASC
 */
export function buildTrendPattern(
    intent: Intent,
    context: SchemaContext
): Partial<AnalyticsPlan> {
    const { target_metric, time_grain = 'month', group_by = [] } = intent

    // Resolve measure
    const measureDef = context.measures.find(m =>
        m.name.toLowerCase() === target_metric.toLowerCase()
    )

    const measure: MeasurePlan = measureDef ? {
        name: measureDef.name,
        expression: measureDef.expression,
        alias: measureDef.name,
        aggregation: extractAggregation(measureDef.expression)
    } : {
        name: target_metric || 'count',
        expression: 'COUNT(*)',
        alias: 'count',
        aggregation: 'COUNT'
    }

    // Find temporal dimension
    const temporalDim = findTemporalDimension(context, group_by)

    if (!temporalDim) {
        // Return partial plan with error flag
        return {
            question_type: 'trend',
            measures: [measure],
            dimensions: [],
            order_by: [],
            visualization_hint: 'line',
            semantic_description: 'Unable to identify time dimension for trend analysis'
        }
    }

    const timeDimension: DimensionPlan = {
        name: temporalDim.name,
        column: temporalDim.column,
        alias: formatTimeAlias(time_grain),
        type: 'temporal',
        time_grain: time_grain,
        expression: buildDateTruncExpression(temporalDim.column, time_grain)
    }

    // Additional grouping dimensions (optional, for multi-series)
    const additionalDims: DimensionPlan[] = group_by
        .filter(g => g.toLowerCase() !== temporalDim.name.toLowerCase())
        .map(dimName => {
            const dimDef = context.dimensions.find(d =>
                d.name.toLowerCase() === dimName.toLowerCase()
            )
            return {
                name: dimDef?.name || dimName,
                column: dimDef?.column || dimName,
                alias: dimDef?.name || dimName,
                type: dimDef?.type || 'categorical'
            }
        })

    // Order by time ascending (chronological)
    const orderBy: OrderByPlan[] = [{
        column: timeDimension.alias,
        direction: 'ASC'
    }]

    return {
        question_type: 'trend',
        measures: [measure],
        dimensions: [timeDimension, ...additionalDims],
        order_by: orderBy,
        visualization_hint: additionalDims.length > 0 ? 'line' : 'line',
        semantic_description: buildTrendDescription(measure, timeDimension, time_grain)
    }
}

/**
 * Find temporal dimension from context or group_by.
 */
function findTemporalDimension(
    context: SchemaContext,
    groupBy: string[]
): { name: string; column: string } | null {
    // First check group_by for explicit time dimension
    for (const g of groupBy) {
        const dim = context.dimensions.find(d =>
            d.name.toLowerCase() === g.toLowerCase() && d.type === 'temporal'
        )
        if (dim) return { name: dim.name, column: dim.column }
    }

    // Fall back to first available temporal dimension
    const temporalDim = context.dimensions.find(d => d.type === 'temporal')
    if (temporalDim) {
        return { name: temporalDim.name, column: temporalDim.column }
    }

    // Look for common date column patterns
    for (const table of context.tables) {
        const dateCol = table.columns.find(c =>
            /date|time|created|updated|timestamp/i.test(c.name) &&
            /date|time|timestamp/i.test(c.type)
        )
        if (dateCol) {
            return { name: dateCol.name, column: dateCol.name }
        }
    }

    return null
}

/**
 * Build DATE_TRUNC expression for time grain.
 */
function buildDateTruncExpression(column: string, grain: TimeGrain): string {
    return `DATE_TRUNC('${grain}', ${column})`
}

/**
 * Format time alias based on grain.
 */
function formatTimeAlias(grain: TimeGrain): string {
    const aliases: Record<TimeGrain, string> = {
        hour: 'hour',
        day: 'date',
        week: 'week',
        month: 'month',
        quarter: 'quarter',
        year: 'year'
    }
    return aliases[grain] || 'period'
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
 * Build semantic description for trend.
 */
function buildTrendDescription(
    measure: MeasurePlan,
    timeDim: DimensionPlan,
    grain: TimeGrain
): string {
    return `${measure.name} over time, grouped by ${grain}`
}

/**
 * Validate trend pattern requirements.
 */
export function validateTrendPattern(plan: Partial<AnalyticsPlan>): string[] {
    const errors: string[] = []

    if (!plan.measures || plan.measures.length === 0) {
        errors.push('Trend pattern requires at least one measure')
    }

    const hasTemporalDim = plan.dimensions?.some(d => d.type === 'temporal')
    if (!hasTemporalDim) {
        errors.push('Trend pattern requires a temporal dimension')
    }

    return errors
}
