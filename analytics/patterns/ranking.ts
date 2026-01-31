/**
 * Ranking Pattern
 * 
 * Handles "Top N" and "Bottom N" queries.
 * Examples: "Top 5 products by revenue", "Worst performing regions"
 */

import {
    AnalyticsPlan,
    MeasurePlan,
    DimensionPlan,
    OrderByPlan,
    SchemaContext
} from '../plans/analyticsPlan'
import { Intent } from '@/lib/zodSchemas'

export interface RankingPatternResult {
    measures: MeasurePlan[]
    dimensions: DimensionPlan[]
    order_by: OrderByPlan[]
    limit: number
}

/**
 * Build ranking pattern from intent.
 * 
 * Ranking queries require:
 * - One measure (what to rank by)
 * - One or more dimensions (what to rank)
 * - ORDER BY DESC (or ASC for bottom-N)
 * - LIMIT
 */
export function buildRankingPattern(
    intent: Intent,
    context: SchemaContext
): Partial<AnalyticsPlan> {
    const { target_metric, group_by = [], limit = 10, order_by } = intent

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
        // Default to COUNT if no measure found
        name: 'count',
        expression: 'COUNT(*)',
        alias: 'count',
        aggregation: 'COUNT'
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

    // If no dimensions specified, try to infer from question
    // For ranking, we need at least one dimension
    if (dimensions.length === 0 && context.dimensions.length > 0) {
        // Use first available categorical dimension
        const fallbackDim = context.dimensions.find(d => d.type === 'categorical')
        if (fallbackDim) {
            dimensions.push({
                name: fallbackDim.name,
                column: fallbackDim.column,
                alias: fallbackDim.name,
                type: fallbackDim.type
            })
        }
    }

    // Build order by
    const orderByPlan: OrderByPlan[] = [{
        column: measure.alias,
        direction: order_by?.direction || 'DESC'
    }]

    return {
        question_type: 'ranking',
        measures: [measure],
        dimensions,
        order_by: orderByPlan,
        limit,
        visualization_hint: 'bar',
        semantic_description: buildSemanticDescription(measure, dimensions, limit)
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
    return 'SUM' // Default
}

/**
 * Build human-readable description.
 */
function buildSemanticDescription(
    measure: MeasurePlan,
    dimensions: DimensionPlan[],
    limit: number
): string {
    const dimNames = dimensions.map(d => d.name).join(', ')
    return `Top ${limit} ${dimNames} ranked by ${measure.name} (highest first)`
}

/**
 * Validate ranking pattern requirements.
 */
export function validateRankingPattern(plan: Partial<AnalyticsPlan>): string[] {
    const errors: string[] = []

    if (!plan.measures || plan.measures.length === 0) {
        errors.push('Ranking pattern requires at least one measure to rank by')
    }

    if (!plan.dimensions || plan.dimensions.length === 0) {
        errors.push('Ranking pattern requires at least one dimension to rank')
    }

    if (!plan.order_by || plan.order_by.length === 0) {
        errors.push('Ranking pattern requires ORDER BY clause')
    }

    if (!plan.limit || plan.limit < 1) {
        errors.push('Ranking pattern requires a positive LIMIT')
    }

    return errors
}
