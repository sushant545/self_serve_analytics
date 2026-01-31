/**
 * Pattern Registry
 * 
 * Central registry for all analytical patterns.
 * Maps question types to their pattern builders.
 */

import { AnalyticsPlan, SchemaContext, QuestionType } from '../plans/analyticsPlan'
import { Intent } from '@/lib/zodSchemas'

import { buildRankingPattern, validateRankingPattern } from './ranking'
import { buildTrendPattern, validateTrendPattern } from './trend'
import { buildComparisonPattern, validateComparisonPattern } from './comparison'
import { buildKPIPattern, validateKPIPattern } from './kpi'
import { buildExplorationPattern, validateExplorationPattern } from './exploration'

// ============================================================
// PATTERN BUILDER TYPE
// ============================================================

export type PatternBuilder = (intent: Intent, context: SchemaContext) => Partial<AnalyticsPlan>
export type PatternValidator = (plan: Partial<AnalyticsPlan>) => string[]

export interface Pattern {
    name: string
    description: string
    build: PatternBuilder
    validate: PatternValidator
}

// ============================================================
// PATTERN REGISTRY
// ============================================================

const patterns: Record<QuestionType, Pattern> = {
    kpi: {
        name: 'KPI',
        description: 'Single aggregate metric value',
        build: buildKPIPattern,
        validate: validateKPIPattern
    },

    trend: {
        name: 'Trend',
        description: 'Time-series analysis',
        build: buildTrendPattern,
        validate: validateTrendPattern
    },

    comparison: {
        name: 'Comparison',
        description: 'Compare across categorical dimensions',
        build: buildComparisonPattern,
        validate: validateComparisonPattern
    },

    ranking: {
        name: 'Ranking',
        description: 'Top-N or Bottom-N analysis',
        build: buildRankingPattern,
        validate: validateRankingPattern
    },

    distribution: {
        name: 'Distribution',
        description: 'Frequency distribution / histogram',
        build: buildComparisonPattern, // Use comparison pattern for now
        validate: validateComparisonPattern
    },

    cohort: {
        name: 'Cohort',
        description: 'User cohort analysis',
        build: buildTrendPattern, // Use trend pattern as base
        validate: validateTrendPattern
    },

    segmentation: {
        name: 'Segmentation',
        description: 'Multi-dimensional breakdown',
        build: buildComparisonPattern, // Use comparison pattern
        validate: validateComparisonPattern
    },

    ratio: {
        name: 'Ratio',
        description: 'Calculated ratio/percentage metrics',
        build: buildKPIPattern, // Use KPI pattern as base
        validate: validateKPIPattern
    },

    exploration: {
        name: 'Exploration',
        description: 'Raw data exploration',
        build: buildExplorationPattern,
        validate: validateExplorationPattern
    }
}

// ============================================================
// PUBLIC API
// ============================================================

/**
 * Get pattern for a question type.
 */
export function getPattern(questionType: QuestionType): Pattern {
    const pattern = patterns[questionType]
    if (!pattern) {
        // Fall back to exploration for unknown types
        return patterns.exploration
    }
    return pattern
}

/**
 * Build partial analytics plan from intent.
 */
export function buildFromIntent(intent: Intent, context: SchemaContext): Partial<AnalyticsPlan> {
    const pattern = getPattern(intent.question_type)
    return pattern.build(intent, context)
}

/**
 * Validate a partial plan against its pattern rules.
 */
export function validatePartialPlan(plan: Partial<AnalyticsPlan>): string[] {
    if (!plan.question_type) {
        return ['Plan must have a question_type']
    }
    const pattern = getPattern(plan.question_type)
    return pattern.validate(plan)
}

/**
 * List all available patterns.
 */
export function listPatterns(): { type: QuestionType; name: string; description: string }[] {
    return Object.entries(patterns).map(([type, pattern]) => ({
        type: type as QuestionType,
        name: pattern.name,
        description: pattern.description
    }))
}
