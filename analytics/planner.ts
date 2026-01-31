/**
 * Analytics Planner
 * 
 * Main orchestrator for the analytics engine.
 * Transforms Intent → AnalyticsPlan using pattern library.
 */

import { Intent } from '@/lib/zodSchemas'
import {
    AnalyticsPlan,
    SchemaContext,
    MeasurePlan,
    DimensionPlan,
    FilterPlan,
    MeasureDefinition,
    DimensionDefinition
} from './plans/analyticsPlan'
import { buildFromIntent, validatePartialPlan } from './patterns'
import { validatePlan, assertValidPlan, PlanValidationError } from './validator'
import {
    initMetadataTables,
    getDatasets,
    getMeasures,
    getDimensions,
    getColumns
} from '@/services/metadataService'

// ============================================================
// SCHEMA CONTEXT BUILDER
// ============================================================

/**
 * Build schema context from metadata tables.
 */
async function buildSchemaContext(): Promise<SchemaContext> {
    await initMetadataTables()

    const datasets = await getDatasets()
    const measures = await getMeasures()
    const dimensions = await getDimensions()

    // Build table info with columns
    const tables = await Promise.all(datasets.map(async (ds) => {
        const cols = await getColumns(ds.id)
        return {
            name: ds.table_name,
            columns: cols.map(c => ({
                name: c.column_name,
                type: c.data_type,
                nullable: true // Assume nullable
            }))
        }
    }))

    // Convert measures to definition format
    const measureDefs: MeasureDefinition[] = measures.map(m => ({
        name: m.name,
        expression: m.expression_sql,
        description: m.description
    }))

    // Convert dimensions to definition format
    const dimensionDefs: DimensionDefinition[] = dimensions.map(d => ({
        name: d.name,
        column: d.column_name,
        type: inferDimensionType(d.column_name),
        description: d.description
    }))

    return {
        tables,
        measures: measureDefs,
        dimensions: dimensionDefs,
        default_table: tables.length > 0 ? tables[0].name : undefined
    }
}

/**
 * Infer dimension type from column name.
 */
function inferDimensionType(columnName: string): DimensionPlan['type'] {
    const lower = columnName.toLowerCase()
    if (/date|time|created|updated|timestamp/.test(lower)) {
        return 'temporal'
    }
    return 'categorical'
}

// ============================================================
// DATASET RESOLUTION
// ============================================================

/**
 * Resolve dataset from intent and context.
 */
async function resolveDataset(intent: Intent, context: SchemaContext): Promise<string> {
    // If explicitly specified in intent
    if (intent.dataset) {
        const match = context.tables.find(t =>
            t.name.toLowerCase().includes(intent.dataset!.toLowerCase()) ||
            intent.dataset!.toLowerCase().includes(t.name.toLowerCase().replace('t_', ''))
        )
        if (match) return match.name
    }

    // Fall back to default table
    if (context.default_table) {
        return context.default_table
    }

    throw new Error('No dataset available. Please upload a CSV or connect to a database.')
}

// ============================================================
// FILTER RESOLUTION
// ============================================================

/**
 * Convert intent filters to plan filters.
 */
function resolveFilters(intent: Intent): FilterPlan[] {
    if (!intent.filters || intent.filters.length === 0) {
        return []
    }

    return intent.filters.map(f => ({
        column: f.column,
        operator: f.operator,
        value: f.value,
        combinator: 'AND'
    }))
}

// ============================================================
// MAIN PLANNER
// ============================================================

/**
 * Create a complete, validated analytics plan from intent.
 */
export async function createAnalyticsPlan(
    intent: Intent,
    questionHint?: string
): Promise<AnalyticsPlan> {
    // 1. Build schema context
    const context = await buildSchemaContext()

    // 2. Resolve dataset
    const dataset = await resolveDataset(intent, context)

    // 3. Build partial plan from pattern
    const partialPlan = buildFromIntent(intent, context)

    // 4. Validate partial plan
    const partialErrors = validatePartialPlan(partialPlan)
    if (partialErrors.length > 0) {
        console.warn('[Planner] Pattern validation warnings:', partialErrors)
    }

    // 5. Build complete plan
    const plan: AnalyticsPlan = {
        question_type: intent.question_type,
        dataset,
        measures: partialPlan.measures || [],
        dimensions: partialPlan.dimensions || [],
        filters: resolveFilters(intent),
        time_range: intent.time_range ? {
            column: intent.time_range.column || 'created_at',
            start: intent.time_range.start,
            end: intent.time_range.end,
            relative: intent.time_range.relative as any
        } : undefined,
        post_aggregations: partialPlan.post_aggregations,
        order_by: partialPlan.order_by || [],
        limit: intent.limit || partialPlan.limit,
        visualization_hint: partialPlan.visualization_hint,
        semantic_description: partialPlan.semantic_description
    }

    // 6. Validate complete plan
    try {
        assertValidPlan(plan)
    } catch (error) {
        if (error instanceof PlanValidationError) {
            console.warn('[Planner] Plan validation failed:', error.errors)
            // Allow execution with warnings for some cases
            if (plan.question_type === 'exploration') {
                // Exploration queries can proceed with minimal requirements
            } else {
                throw error
            }
        } else {
            throw error
        }
    }

    console.log('[Planner] Created analytics plan:', JSON.stringify(plan, null, 2))

    return plan
}

/**
 * Get schema context for external use (e.g., prompts).
 */
export async function getSchemaContext(): Promise<SchemaContext> {
    return buildSchemaContext()
}
