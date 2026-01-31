/**
 * Comparison Pattern
 * 
 * Handles side-by-side comparison queries.
 * Examples: "Revenue by region", "Orders by product category"
 */

import {
    AnalyticsPlan,
    MeasurePlan,
    DimensionPlan,
    OrderByPlan,
    SchemaContext
} from '../plans/analyticsPlan'
import { Intent } from '@/lib/zodSchemas'

/**
 * Build comparison pattern from intent.
 * 
 * Comparison queries require:
 * - One or more measures (what to compare)
 * - One or more categorical dimensions (comparison groups)
 * - ORDER BY (optional, typically by measure DESC)
 */
export function buildComparisonPattern(
    intent: Intent,
    context: SchemaContext
): Partial<AnalyticsPlan> {
    const { target_metric, group_by = [], order_by, limit } = intent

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
        name: target_metric || 'total',
        expression: `SUM(${target_metric || 'amount'})`,
        alias: target_metric || 'total',
        aggregation: 'SUM'
    }

    // Resolve dimensions
    const dimensions: DimensionPlan[] = group_by.map(dimName => {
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

    // Build order by (default: by measure descending)
    const orderByPlan: OrderByPlan[] = order_by ? [{
        column: order_by.column,
        direction: order_by.direction
    }] : [{
        column: measure.alias,
        direction: 'DESC'
    }]

    // Determine visualization based on dimension count
    let vizHint: AnalyticsPlan['visualization_hint'] = 'bar'
    if (dimensions.length === 2) {
        vizHint = 'bar' // Grouped bar chart
    } else if (dimensions.length > 2) {
        vizHint = 'table' // Too complex for simple chart
    }

    return {
        question_type: 'comparison',
        measures: [measure],
        dimensions,
        order_by: orderByPlan,
        limit: limit || 50,
        visualization_hint: vizHint,
        semantic_description: buildComparisonDescription(measure, dimensions)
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
 * Build semantic description for comparison.
 */
function buildComparisonDescription(
    measure: MeasurePlan,
    dimensions: DimensionPlan[]
): string {
    const dimNames = dimensions.map(d => d.name).join(' and ')
    return `${measure.name} compared across ${dimNames}`
}

/**
 * Validate comparison pattern requirements.
 */
export function validateComparisonPattern(plan: Partial<AnalyticsPlan>): string[] {
    const errors: string[] = []

    if (!plan.measures || plan.measures.length === 0) {
        errors.push('Comparison pattern requires at least one measure')
    }

    if (!plan.dimensions || plan.dimensions.length === 0) {
        errors.push('Comparison pattern requires at least one dimension to compare across')
    }

    return errors
}
