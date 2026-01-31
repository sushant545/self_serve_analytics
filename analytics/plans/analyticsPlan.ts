/**
 * Analytics Intermediate Representation (AIR)
 * 
 * Core type system for enterprise-grade analytical query planning.
 * All analytical reasoning flows through these types.
 */

// ============================================================
// QUESTION TYPES
// ============================================================

/**
 * Analytical question classification.
 * Determines which pattern to apply for query generation.
 */
export type QuestionType =
    | 'kpi'           // Single metric value (e.g., "What is total revenue?")
    | 'trend'         // Time-series analysis (e.g., "Revenue by month")
    | 'comparison'    // Compare across dimensions (e.g., "Revenue by region")
    | 'distribution'  // Frequency/histogram (e.g., "Orders by price range")
    | 'ranking'       // Top-K analysis (e.g., "Top 5 products")
    | 'cohort'        // User cohort analysis (e.g., "Retention by signup month")
    | 'segmentation'  // Multi-dimensional breakdown
    | 'ratio'         // Percentage/ratio metrics (e.g., "Conversion rate", "MoM growth")
    | 'exploration'   // Raw data exploration

// ============================================================
// MEASURE PLAN
// ============================================================

export type AggregationType =
    | 'SUM'
    | 'COUNT'
    | 'AVG'
    | 'MIN'
    | 'MAX'
    | 'COUNT_DISTINCT'
    | 'MEDIAN'
    | 'PERCENTILE'

export type FormatType = 'currency' | 'percent' | 'number' | 'integer'

export interface MeasurePlan {
    /** Human-readable name */
    name: string

    /** Raw SQL expression (e.g., "SUM(amount)") */
    expression: string

    /** Output column alias */
    alias: string

    /** Aggregation function used */
    aggregation: AggregationType

    /** Display format hint */
    format?: FormatType

    /** Source column (for simple aggregations) */
    source_column?: string
}

// ============================================================
// DIMENSION PLAN
// ============================================================

export type DimensionType = 'categorical' | 'temporal' | 'numeric_bucket'

export type TimeGrain = 'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year'

export interface DimensionPlan {
    /** Human-readable name */
    name: string

    /** Raw column name in the table */
    column: string

    /** Output column alias */
    alias: string

    /** Dimension classification */
    type: DimensionType

    /** Time granularity for temporal dimensions */
    time_grain?: TimeGrain

    /** SQL expression for derived dimensions */
    expression?: string
}

// ============================================================
// FILTER PLAN
// ============================================================

export type FilterOperator =
    | '='
    | '!='
    | '>'
    | '<'
    | '>='
    | '<='
    | 'IN'
    | 'NOT IN'
    | 'BETWEEN'
    | 'LIKE'
    | 'IS NULL'
    | 'IS NOT NULL'

export type FilterCombinator = 'AND' | 'OR'

export interface FilterPlan {
    /** Column or expression to filter on */
    column: string

    /** Comparison operator */
    operator: FilterOperator

    /** Filter value(s) */
    value: string | number | boolean | (string | number)[] | null

    /** How to combine with other filters */
    combinator?: FilterCombinator
}

// ============================================================
// TIME RANGE PLAN
// ============================================================

export type RelativeTimeRange =
    | 'today'
    | 'yesterday'
    | 'last_7_days'
    | 'last_30_days'
    | 'last_90_days'
    | 'this_week'
    | 'this_month'
    | 'this_quarter'
    | 'this_year'
    | 'mtd'           // Month to date
    | 'qtd'           // Quarter to date
    | 'ytd'           // Year to date
    | 'previous_period'

export interface TimeRangePlan {
    /** Date/timestamp column */
    column: string

    /** Absolute start date (ISO format) */
    start?: string

    /** Absolute end date (ISO format) */
    end?: string

    /** Relative time range */
    relative?: RelativeTimeRange
}

// ============================================================
// POST-AGGREGATION PLAN (Window Functions, Calculated Fields)
// ============================================================

export type PostAggregationType =
    | 'ratio'           // numerator / denominator
    | 'difference'      // current - previous
    | 'percent_change'  // (current - previous) / previous * 100
    | 'running_total'   // cumulative sum
    | 'rank'            // row ranking
    | 'moving_average'  // rolling average
    | 'lag'             // previous period value
    | 'lead'            // next period value

export interface PostAggregationPlan {
    /** Type of post-aggregation */
    type: PostAggregationType

    /** Output column alias */
    alias: string

    /** Reference to measure alias (for ratio numerator) */
    numerator?: string

    /** Reference to measure alias (for ratio denominator) */
    denominator?: string

    /** Source measure for window functions */
    source_measure?: string

    /** PARTITION BY columns for window functions */
    partition_by?: string[]

    /** ORDER BY column for window functions */
    order_by?: string

    /** Window size for moving calculations */
    window_size?: number

    /** Offset for lag/lead operations */
    offset?: number
}

// ============================================================
// ORDER BY PLAN
// ============================================================

export type SortDirection = 'ASC' | 'DESC'

export interface OrderByPlan {
    /** Column or alias to sort by */
    column: string

    /** Sort direction */
    direction: SortDirection

    /** Handle nulls */
    nulls?: 'FIRST' | 'LAST'
}

// ============================================================
// VISUALIZATION HINT
// ============================================================

export type VisualizationHint =
    | 'line'      // Time series
    | 'bar'       // Categorical comparison
    | 'kpi'       // Single metric card
    | 'table'     // Tabular data
    | 'heatmap'   // Two-dimensional matrix
    | 'histogram' // Distribution
    | 'pie'       // Part-of-whole
    | 'scatter'   // Correlation
    | 'area'      // Stacked time series

// ============================================================
// MAIN ANALYTICS PLAN
// ============================================================

export interface AnalyticsPlan {
    /** Analytical question type - determines processing pattern */
    question_type: QuestionType

    /** Target dataset/table name */
    dataset: string

    /** Measures to aggregate */
    measures: MeasurePlan[]

    /** Dimensions to group by */
    dimensions: DimensionPlan[]

    /** Filter conditions */
    filters: FilterPlan[]

    /** Time range restriction */
    time_range?: TimeRangePlan

    /** Post-aggregation calculations */
    post_aggregations?: PostAggregationPlan[]

    /** Result ordering */
    order_by: OrderByPlan[]

    /** Result limit */
    limit?: number

    /** Suggested visualization type */
    visualization_hint?: VisualizationHint

    /** Human-readable description of what this query answers */
    semantic_description?: string

    /** For comparison queries: what to compare against */
    comparison?: {
        type: 'previous_period' | 'same_period_last_year' | 'target'
        target_value?: number
    }
}

// ============================================================
// VALIDATION STATUS
// ============================================================

export interface PlanValidationResult {
    valid: boolean
    errors: string[]
    warnings: string[]
}

// ============================================================
// SCHEMA CONTEXT (passed to planner)
// ============================================================

export interface ColumnInfo {
    name: string
    type: string
    nullable: boolean
}

export interface TableInfo {
    name: string
    columns: ColumnInfo[]
}

export interface MeasureDefinition {
    name: string
    expression: string
    description?: string
}

export interface DimensionDefinition {
    name: string
    column: string
    type: DimensionType
    description?: string
}

export interface SchemaContext {
    tables: TableInfo[]
    measures: MeasureDefinition[]
    dimensions: DimensionDefinition[]
    default_table?: string
}
