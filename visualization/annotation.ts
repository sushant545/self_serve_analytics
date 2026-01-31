/**
 * Semantic Annotation Generator
 * 
 * Generates human-readable descriptions of analytics results.
 * Auto-generates meaning from AnalyticsPlan.
 */

import { AnalyticsPlan, MeasurePlan, DimensionPlan, TimeGrain } from '@/analytics/plans/analyticsPlan'

// ============================================================
// ANNOTATION TEMPLATES
// ============================================================

interface AnnotationTemplate {
    questionType: string
    template: (plan: AnalyticsPlan) => string
}

const templates: AnnotationTemplate[] = [
    {
        questionType: 'kpi',
        template: (plan) => {
            const measure = plan.measures[0]
            const aggWord = getAggregationVerb(measure.aggregation)
            const filterDesc = getFilterDescription(plan)
            return `This shows the ${aggWord} ${measure.name}${filterDesc}.`
        }
    },
    {
        questionType: 'trend',
        template: (plan) => {
            const measure = plan.measures[0]
            const timeDim = plan.dimensions.find(d => d.type === 'temporal')
            const grain = timeDim?.time_grain || 'period'
            const filterDesc = getFilterDescription(plan)
            return `This chart shows ${measure.name} over time, aggregated by ${grain}${filterDesc}.`
        }
    },
    {
        questionType: 'ranking',
        template: (plan) => {
            const measure = plan.measures[0]
            const dim = plan.dimensions[0]
            const limit = plan.limit || 10
            const order = plan.order_by[0]?.direction === 'ASC' ? 'lowest' : 'highest'
            return `This shows the top ${limit} ${dim?.name || 'items'} by ${order} ${measure.name}.`
        }
    },
    {
        questionType: 'comparison',
        template: (plan) => {
            const measure = plan.measures[0]
            const dims = plan.dimensions.map(d => d.name).join(' and ')
            const filterDesc = getFilterDescription(plan)
            return `This compares ${measure.name} across different ${dims}${filterDesc}.`
        }
    },
    {
        questionType: 'distribution',
        template: (plan) => {
            const dim = plan.dimensions[0]
            return `This shows the distribution of records by ${dim?.name || 'category'}.`
        }
    },
    {
        questionType: 'cohort',
        template: (plan) => {
            const dims = plan.dimensions.map(d => d.name).join(' vs ')
            return `This shows cohort analysis with ${dims}.`
        }
    },
    {
        questionType: 'ratio',
        template: (plan) => {
            const measure = plan.measures[0]
            return `This shows the ${measure.name} ratio/percentage.`
        }
    },
    {
        questionType: 'exploration',
        template: (plan) => {
            const limit = plan.limit || 100
            return `Raw data sample showing ${limit} rows from ${plan.dataset}.`
        }
    }
]

// ============================================================
// HELPER FUNCTIONS
// ============================================================

function getAggregationVerb(aggregation: MeasurePlan['aggregation']): string {
    const verbs: Record<string, string> = {
        SUM: 'total',
        COUNT: 'count of',
        AVG: 'average',
        MIN: 'minimum',
        MAX: 'maximum',
        COUNT_DISTINCT: 'unique count of',
        MEDIAN: 'median',
        PERCENTILE: 'percentile of'
    }
    return verbs[aggregation] || aggregation.toLowerCase()
}

function getFilterDescription(plan: AnalyticsPlan): string {
    if (plan.filters.length === 0 && !plan.time_range) {
        return ' across all data'
    }

    const parts: string[] = []

    // Time range
    if (plan.time_range) {
        if (plan.time_range.relative) {
            parts.push(`for ${formatRelativeTime(plan.time_range.relative)}`)
        } else if (plan.time_range.start && plan.time_range.end) {
            parts.push(`from ${plan.time_range.start} to ${plan.time_range.end}`)
        }
    }

    // Filters
    if (plan.filters.length > 0) {
        const filterDescs = plan.filters.slice(0, 2).map(f =>
            `${f.column} ${f.operator} ${formatFilterValue(f.value)}`
        )
        if (plan.filters.length > 2) {
            filterDescs.push(`and ${plan.filters.length - 2} more filters`)
        }
        parts.push(`where ${filterDescs.join(', ')}`)
    }

    return parts.length > 0 ? ` ${parts.join(', ')}` : ''
}

function formatRelativeTime(relative: string): string {
    const formats: Record<string, string> = {
        today: 'today',
        yesterday: 'yesterday',
        last_7_days: 'the last 7 days',
        last_30_days: 'the last 30 days',
        last_90_days: 'the last 90 days',
        this_week: 'this week',
        this_month: 'this month',
        this_quarter: 'this quarter',
        this_year: 'this year',
        mtd: 'month to date',
        qtd: 'quarter to date',
        ytd: 'year to date'
    }
    return formats[relative] || relative.replace(/_/g, ' ')
}

function formatFilterValue(value: any): string {
    if (value === null) return 'null'
    if (Array.isArray(value)) return `(${value.slice(0, 3).join(', ')}${value.length > 3 ? '...' : ''})`
    return String(value)
}

// ============================================================
// PUBLIC API
// ============================================================

/**
 * Generate semantic annotation for a plan.
 */
export function generateAnnotation(plan: AnalyticsPlan): string {
    // Use plan's existing description if available
    if (plan.semantic_description) {
        return plan.semantic_description
    }

    // Find matching template
    const template = templates.find(t => t.questionType === plan.question_type)
    if (template) {
        return template.template(plan)
    }

    // Generic fallback
    const measureNames = plan.measures.map(m => m.name).join(', ')
    const dimNames = plan.dimensions.map(d => d.name).join(', ')

    if (measureNames && dimNames) {
        return `This shows ${measureNames} broken down by ${dimNames}.`
    } else if (measureNames) {
        return `This shows ${measureNames}.`
    }

    return `Query results from ${plan.dataset}.`
}

/**
 * Generate title for visualization.
 */
export function generateTitle(plan: AnalyticsPlan): string {
    if (plan.measures.length === 0) {
        return `Data from ${plan.dataset}`
    }

    const measureName = plan.measures[0].name

    if (plan.dimensions.length === 0) {
        return `Total ${measureName}`
    }

    const dimName = plan.dimensions[0].name

    if (plan.question_type === 'ranking') {
        return `Top ${plan.limit || 10} ${dimName} by ${measureName}`
    }

    if (plan.question_type === 'trend') {
        return `${measureName} Over Time`
    }

    return `${measureName} by ${dimName}`
}
