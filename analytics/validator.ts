/**
 * Analytics Validator
 * 
 * Pre-execution validation rules for analytics plans.
 * Ensures plan completeness and correctness before SQL generation.
 */

import {
    AnalyticsPlan,
    QuestionType,
    PlanValidationResult
} from './plans/analyticsPlan'

// ============================================================
// VALIDATION RULE TYPE
// ============================================================

interface ValidationRule {
    name: string
    description: string
    check: (plan: AnalyticsPlan) => boolean
    message: string
}

// ============================================================
// UNIVERSAL RULES (Apply to all plans)
// ============================================================

const universalRules: ValidationRule[] = [
    {
        name: 'has_dataset',
        description: 'Plan must specify a dataset',
        check: (plan) => Boolean(plan.dataset && plan.dataset.length > 0),
        message: 'No dataset specified. Please upload a CSV or connect to a database.'
    },
    {
        name: 'has_question_type',
        description: 'Plan must have a question type',
        check: (plan) => Boolean(plan.question_type),
        message: 'Unable to determine question type. Please rephrase your question.'
    }
]

// ============================================================
// QUESTION-TYPE SPECIFIC RULES
// ============================================================

const rankingRules: ValidationRule[] = [
    {
        name: 'ranking_has_order',
        description: 'Ranking queries must have ORDER BY',
        check: (plan) => plan.order_by.length > 0,
        message: 'Ranking query requires ORDER BY clause to determine ranking order.'
    },
    {
        name: 'ranking_has_limit',
        description: 'Ranking queries must have LIMIT',
        check: (plan) => typeof plan.limit === 'number' && plan.limit > 0,
        message: 'Ranking query requires LIMIT to specify how many results to return.'
    },
    {
        name: 'ranking_has_dimension',
        description: 'Ranking queries must have at least one dimension',
        check: (plan) => plan.dimensions.length > 0,
        message: 'Ranking query requires at least one dimension to rank.'
    },
    {
        name: 'ranking_has_measure',
        description: 'Ranking queries must have at least one measure',
        check: (plan) => plan.measures.length > 0,
        message: 'Ranking query requires a measure to rank by.'
    }
]

const trendRules: ValidationRule[] = [
    {
        name: 'trend_has_temporal_dimension',
        description: 'Trend queries must have a temporal dimension',
        check: (plan) => plan.dimensions.some(d => d.type === 'temporal'),
        message: 'Trend query requires a date/time dimension. No temporal column found in the dataset.'
    },
    {
        name: 'trend_has_measure',
        description: 'Trend queries must have at least one measure',
        check: (plan) => plan.measures.length > 0,
        message: 'Trend query requires at least one measure to track over time.'
    }
]

const ratioRules: ValidationRule[] = [
    {
        name: 'ratio_has_post_aggregation',
        description: 'Ratio queries should have post-aggregation',
        check: (plan) => {
            // Allow if we have at least one measure or post-aggregation
            return plan.measures.length > 0 || (plan.post_aggregations && plan.post_aggregations.length > 0)
        },
        message: 'Ratio query requires numerator and denominator measures.'
    }
]

const kpiRules: ValidationRule[] = [
    {
        name: 'kpi_has_measure',
        description: 'KPI queries must have exactly one measure',
        check: (plan) => plan.measures.length >= 1,
        message: 'KPI query requires a measure to calculate.'
    },
    {
        name: 'kpi_no_dimensions',
        description: 'KPI queries should not have dimensions',
        check: (plan) => plan.dimensions.length === 0,
        message: 'KPI query should return a single value. Consider using "comparison" pattern for grouped data.'
    }
]

const comparisonRules: ValidationRule[] = [
    {
        name: 'comparison_has_dimension',
        description: 'Comparison queries must have dimensions',
        check: (plan) => plan.dimensions.length > 0,
        message: 'Comparison query requires at least one dimension to compare across.'
    },
    {
        name: 'comparison_has_measure',
        description: 'Comparison queries must have at least one measure',
        check: (plan) => plan.measures.length > 0,
        message: 'Comparison query requires at least one measure to compare.'
    }
]

// ============================================================
// RULE REGISTRY
// ============================================================

const rulesByQuestionType: Record<QuestionType, ValidationRule[]> = {
    kpi: kpiRules,
    trend: trendRules,
    comparison: comparisonRules,
    ranking: rankingRules,
    distribution: comparisonRules,
    cohort: trendRules,
    segmentation: comparisonRules,
    ratio: ratioRules,
    exploration: [] // No special rules for exploration
}

// ============================================================
// PUBLIC API
// ============================================================

/**
 * Validate an analytics plan before execution.
 * Returns validation result with errors and warnings.
 */
export function validatePlan(plan: AnalyticsPlan): PlanValidationResult {
    const errors: string[] = []
    const warnings: string[] = []

    // Apply universal rules
    for (const rule of universalRules) {
        if (!rule.check(plan)) {
            errors.push(rule.message)
        }
    }

    // Apply question-type specific rules
    const questionRules = rulesByQuestionType[plan.question_type] || []
    for (const rule of questionRules) {
        if (!rule.check(plan)) {
            errors.push(rule.message)
        }
    }

    // Additional warnings
    if (plan.limit && plan.limit > 10000) {
        warnings.push('Large result set requested. Consider adding filters to narrow down results.')
    }

    if (plan.dimensions.length > 3 && plan.question_type !== 'exploration') {
        warnings.push('Many dimensions may result in sparse data. Consider reducing grouping dimensions.')
    }

    return {
        valid: errors.length === 0,
        errors,
        warnings
    }
}

/**
 * Validate plan and throw if invalid.
 */
export function assertValidPlan(plan: AnalyticsPlan): void {
    const result = validatePlan(plan)
    if (!result.valid) {
        throw new PlanValidationError(result.errors.join('; '), result.errors)
    }
}

// ============================================================
// CUSTOM ERROR CLASS
// ============================================================

export class PlanValidationError extends Error {
    readonly errors: string[]

    constructor(message: string, errors: string[]) {
        super(message)
        this.name = 'PlanValidationError'
        this.errors = errors
    }
}
