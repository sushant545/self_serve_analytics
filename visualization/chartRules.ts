/**
 * Chart Rules Engine
 * 
 * Deterministic rule-based chart type selection.
 * No guessing - every visualization decision is explainable.
 */

import { AnalyticsPlan, QuestionType, DimensionPlan, MeasurePlan } from '@/analytics/plans/analyticsPlan'
import { VisualizationSpec, ChartType } from '@/lib/zodSchemas'

// ============================================================
// CHART RULE INTERFACE
// ============================================================

interface ChartRule {
    name: string
    description: string
    priority: number  // Higher = more specific, checked first
    matches: (plan: AnalyticsPlan) => boolean
    chartType: ChartType
}

// ============================================================
// CHART RULES (ordered by priority)
// ============================================================

const chartRules: ChartRule[] = [
    // RULE: KPI - Single value
    {
        name: 'kpi_single_value',
        description: 'Single aggregate value with no dimensions',
        priority: 100,
        matches: (plan) =>
            plan.question_type === 'kpi' ||
            (plan.measures.length >= 1 && plan.dimensions.length === 0),
        chartType: 'kpi'
    },

    // RULE: Time series line chart
    {
        name: 'trend_line',
        description: 'Time-series data with temporal dimension',
        priority: 90,
        matches: (plan) =>
            plan.question_type === 'trend' ||
            plan.dimensions.some(d => d.type === 'temporal'),
        chartType: 'line'
    },

    // RULE: Ranking horizontal bar
    {
        name: 'ranking_bar',
        description: 'Top-N ranking with categorical dimension',
        priority: 85,
        matches: (plan) =>
            plan.question_type === 'ranking' &&
            plan.dimensions.length === 1 &&
            plan.order_by.length > 0,
        chartType: 'bar'
    },

    // RULE: Comparison bar chart
    {
        name: 'comparison_bar',
        description: 'Comparison across categorical dimensions',
        priority: 80,
        matches: (plan) =>
            plan.question_type === 'comparison' &&
            plan.dimensions.length >= 1 &&
            plan.dimensions.every(d => d.type === 'categorical'),
        chartType: 'bar'
    },

    // RULE: Distribution histogram
    {
        name: 'distribution_histogram',
        description: 'Frequency distribution',
        priority: 75,
        matches: (plan) =>
            plan.question_type === 'distribution',
        chartType: 'histogram'
    },

    // RULE: Cohort heatmap
    {
        name: 'cohort_heatmap',
        description: 'Two-dimensional cohort data',
        priority: 70,
        matches: (plan) =>
            plan.question_type === 'cohort' &&
            plan.dimensions.length >= 2,
        chartType: 'heatmap'
    },

    // RULE: Multi-series grouped bar
    {
        name: 'multi_dimension_bar',
        description: 'Multiple categorical dimensions',
        priority: 60,
        matches: (plan) =>
            plan.dimensions.length === 2 &&
            plan.measures.length === 1,
        chartType: 'bar'
    },

    // RULE: Pie chart for part-of-whole
    {
        name: 'part_of_whole_pie',
        description: 'Single dimension with percentage breakdown',
        priority: 50,
        matches: (plan) =>
            plan.measures.length === 1 &&
            plan.dimensions.length === 1 &&
            (plan.limit || 0) <= 8 &&  // Pie works best with few categories
            plan.question_type !== 'trend' &&
            plan.question_type !== 'ranking',
        chartType: 'pie'
    },

    // RULE: Complex data as table
    {
        name: 'complex_table',
        description: 'Complex multi-dimensional data',
        priority: 20,
        matches: (plan) =>
            plan.dimensions.length > 2 ||
            plan.measures.length > 3,
        chartType: 'table'
    },

    // RULE: Exploration as table
    {
        name: 'exploration_table',
        description: 'Raw data exploration',
        priority: 10,
        matches: (plan) =>
            plan.question_type === 'exploration' ||
            (plan.measures.length === 0 && plan.dimensions.length === 0),
        chartType: 'table'
    },

    // RULE: Default fallback
    {
        name: 'default_table',
        description: 'Fallback to table for unmatched patterns',
        priority: 0,
        matches: () => true,
        chartType: 'table'
    }
]

// ============================================================
// PUBLIC API
// ============================================================

/**
 * Determine the appropriate chart type for a plan.
 */
export function determineChartType(plan: AnalyticsPlan): ChartType {
    // Use plan's visualization hint if available
    if (plan.visualization_hint) {
        return plan.visualization_hint as ChartType
    }

    // Sort rules by priority (highest first)
    const sortedRules = [...chartRules].sort((a, b) => b.priority - a.priority)

    // Find first matching rule
    for (const rule of sortedRules) {
        if (rule.matches(plan)) {
            return rule.chartType
        }
    }

    // Should never reach here due to default rule
    return 'table'
}

/**
 * Build complete visualization specification.
 */
export function buildVisualizationSpec(plan: AnalyticsPlan): VisualizationSpec {
    const chartType = determineChartType(plan)

    // Extract axis fields
    const xField = plan.dimensions.length > 0 ? plan.dimensions[0].alias : undefined
    const yField = plan.measures.length > 0 ? plan.measures[0].alias : undefined
    const colorField = plan.dimensions.length > 1 ? plan.dimensions[1].alias : undefined

    // Build spec based on chart type
    switch (chartType) {
        case 'kpi':
            return {
                type: 'kpi',
                value: yField,
                title: plan.semantic_description || `Total ${yField || 'Value'}`,
                description: plan.semantic_description
            }

        case 'line':
            return {
                type: 'line',
                x: xField,
                y: yField,
                color: colorField,
                title: plan.semantic_description,
                description: plan.semantic_description
            }

        case 'bar':
            return {
                type: 'bar',
                x: xField,
                y: yField,
                color: colorField,
                title: plan.semantic_description,
                description: plan.semantic_description
            }

        case 'pie':
            return {
                type: 'pie',
                label: xField,
                value: yField,
                title: plan.semantic_description,
                description: plan.semantic_description
            }

        case 'histogram':
            return {
                type: 'histogram',
                x: xField || yField,
                title: plan.semantic_description,
                description: plan.semantic_description
            }

        case 'heatmap':
            return {
                type: 'heatmap',
                x: plan.dimensions[0]?.alias,
                y: plan.dimensions[1]?.alias,
                color: yField,
                title: plan.semantic_description,
                description: plan.semantic_description
            }

        case 'table':
        default:
            return {
                type: 'table',
                title: plan.semantic_description || 'Data Results',
                description: plan.semantic_description
            }
    }
}

/**
 * Get rule that matched for debugging/auditing.
 */
export function explainChartSelection(plan: AnalyticsPlan): { rule: string; description: string } {
    const sortedRules = [...chartRules].sort((a, b) => b.priority - a.priority)

    for (const rule of sortedRules) {
        if (rule.matches(plan)) {
            return {
                rule: rule.name,
                description: rule.description
            }
        }
    }

    return {
        rule: 'default_table',
        description: 'No specific rule matched'
    }
}
