/**
 * Comprehensive Zod Schemas
 * 
 * Strict validation for all LLM outputs and internal types.
 * No free-form JSON allowed.
 */

import { z } from 'zod'

// ============================================================
// QUESTION TYPE SCHEMA
// ============================================================

export const QuestionTypeSchema = z.enum([
    'kpi',
    'trend',
    'comparison',
    'distribution',
    'ranking',
    'cohort',
    'segmentation',
    'ratio',
    'exploration'
])

export type QuestionType = z.infer<typeof QuestionTypeSchema>

// ============================================================
// TIME GRAIN SCHEMA
// ============================================================

export const TimeGrainSchema = z.enum([
    'hour',
    'day',
    'week',
    'month',
    'quarter',
    'year'
])

export type TimeGrain = z.infer<typeof TimeGrainSchema>

// ============================================================
// RELATIVE TIME RANGE SCHEMA
// ============================================================

export const RelativeTimeRangeSchema = z.enum([
    'today',
    'yesterday',
    'last_7_days',
    'last_30_days',
    'last_90_days',
    'this_week',
    'this_month',
    'this_quarter',
    'this_year',
    'mtd',
    'qtd',
    'ytd',
    'previous_period'
])

export type RelativeTimeRange = z.infer<typeof RelativeTimeRangeSchema>

// ============================================================
// FILTER OPERATOR SCHEMA
// ============================================================

export const FilterOperatorSchema = z.enum([
    '=',
    '!=',
    '>',
    '<',
    '>=',
    '<=',
    'IN',
    'NOT IN',
    'BETWEEN',
    'LIKE',
    'IS NULL',
    'IS NOT NULL'
])

export type FilterOperator = z.infer<typeof FilterOperatorSchema>

// ============================================================
// COMPARISON TYPE SCHEMA
// ============================================================

export const ComparisonTypeSchema = z.enum([
    'vs_previous_period',
    'vs_same_period_last_year',
    'vs_target',
    'across_segments'
])

export type ComparisonType = z.infer<typeof ComparisonTypeSchema>

// ============================================================
// ORDER BY SCHEMA
// ============================================================

export const OrderBySchema = z.object({
    column: z.string(),
    direction: z.enum(['ASC', 'DESC']).default('DESC')
})

export type OrderBy = z.infer<typeof OrderBySchema>

// ============================================================
// FILTER SCHEMA
// ============================================================

export const FilterSchema = z.object({
    column: z.string(),
    operator: FilterOperatorSchema,
    value: z.union([
        z.string(),
        z.number(),
        z.boolean(),
        z.array(z.union([z.string(), z.number()])),
        z.null()
    ])
})

export type Filter = z.infer<typeof FilterSchema>

// ============================================================
// TIME RANGE SCHEMA
// ============================================================

export const TimeRangeSchema = z.object({
    column: z.string().optional(),
    start: z.string().optional(),
    end: z.string().optional(),
    relative: RelativeTimeRangeSchema.optional()
})

export type TimeRange = z.infer<typeof TimeRangeSchema>

// ============================================================
// INTENT SCHEMA (LLM Output)
// ============================================================

export const IntentSchema = z.object({
    /** Classification of the analytical question */
    question_type: QuestionTypeSchema,

    /** Primary metric to calculate */
    target_metric: z.string(),

    /** Secondary metric (for ratios, comparisons) */
    secondary_metric: z.string().optional(),

    /** Target dataset/table */
    dataset: z.string().optional(),

    /** Time granularity for trends */
    time_grain: TimeGrainSchema.optional(),

    /** Dimensions to group by */
    group_by: z.array(z.string()).optional(),

    /** Filter conditions */
    filters: z.array(FilterSchema).optional(),

    /** Time range restriction */
    time_range: TimeRangeSchema.optional(),

    /** Result ordering */
    order_by: OrderBySchema.optional(),

    /** Result limit */
    limit: z.number().int().positive().optional(),

    /** Comparison type (for comparison queries) */
    comparison_type: ComparisonTypeSchema.optional()
})

export type Intent = z.infer<typeof IntentSchema>

// ============================================================
// LLM RESPONSE SCHEMA
// ============================================================

export const LLMResponseSchema = z.object({
    intent: IntentSchema,
    confidence: z.number().min(0).max(1).optional(),
    reasoning: z.string().optional()
})

export type LLMResponse = z.infer<typeof LLMResponseSchema>

// ============================================================
// SQL REPAIR SCHEMA (Self-Healing)
// ============================================================

export const SQLRepairSchema = z.object({
    /** Corrected SQL query */
    fixed_sql: z.string(),

    /** Explanation of what was fixed */
    reason: z.string(),

    /** Confidence in the fix */
    confidence: z.number().min(0).max(1).optional()
})

export type SQLRepair = z.infer<typeof SQLRepairSchema>

// ============================================================
// VISUALIZATION SPEC SCHEMA
// ============================================================

export const ChartTypeSchema = z.enum([
    'line',
    'bar',
    'kpi',
    'table',
    'heatmap',
    'histogram',
    'pie',
    'scatter',
    'area'
])

export type ChartType = z.infer<typeof ChartTypeSchema>

export const VisualizationSpecSchema = z.object({
    /** Chart type */
    type: ChartTypeSchema,

    /** X-axis field (for bar, line, scatter) */
    x: z.string().optional(),

    /** Y-axis field (for bar, line, scatter) */
    y: z.string().optional(),

    /** Color/series field */
    color: z.string().optional(),

    /** Size field (for scatter) */
    size: z.string().optional(),

    /** Value field (for KPI, pie) */
    value: z.string().optional(),

    /** Label field (for pie) */
    label: z.string().optional(),

    /** Chart title */
    title: z.string().optional(),

    /** Semantic description */
    description: z.string().optional()
})

export type VisualizationSpec = z.infer<typeof VisualizationSpecSchema>

// ============================================================
// ANALYTICS RESULT SCHEMA
// ============================================================

export const AnalyticsResultSchema = z.object({
    /** Query result data */
    data: z.array(z.record(z.any())),

    /** Row count */
    row_count: z.number(),

    /** Column names */
    columns: z.array(z.string()),

    /** Generated SQL */
    sql: z.string(),

    /** Visualization specification */
    viz: VisualizationSpecSchema,

    /** Semantic annotation */
    annotation: z.string().optional(),

    /** Execution time in ms */
    execution_time_ms: z.number().optional()
})

export type AnalyticsResult = z.infer<typeof AnalyticsResultSchema>

// ============================================================
// VALIDATION HELPERS
// ============================================================

export function validateIntent(data: unknown): Intent {
    return IntentSchema.parse(data)
}

export function validateLLMResponse(data: unknown): LLMResponse {
    return LLMResponseSchema.parse(data)
}

export function validateSQLRepair(data: unknown): SQLRepair {
    return SQLRepairSchema.parse(data)
}

export function safeParseIntent(data: unknown): { success: true; data: Intent } | { success: false; error: z.ZodError } {
    const result = IntentSchema.safeParse(data)
    if (result.success) {
        return { success: true, data: result.data }
    }
    return { success: false, error: result.error }
}
