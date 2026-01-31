/**
 * Chat API Route
 * 
 * Main entry point for analytics queries.
 * Uses the new enterprise analytics engine.
 */

import { NextRequest, NextResponse } from 'next/server'
import { getIntent, fixSql } from '@/services/intentService'
import { createAnalyticsPlan } from '@/analytics/planner'
import { compileSQL } from '@/sql/sqlBuilder'
import { executeSql } from '@/services/executionService'
import { buildVisualizationSpec, determineChartType } from '@/visualization/chartRules'
import { generateAnnotation, generateTitle } from '@/visualization/annotation'
import { validatePlan } from '@/analytics/validator'

// Polyfill for BigInt serialization
(BigInt.prototype as any).toJSON = function () {
    const val = Number(this)
    if (Number.isSafeInteger(val)) {
        return val
    }
    return this.toString()
}

// ============================================================
// QUALITY GATES
// ============================================================

interface QualityCheckResult {
    passed: boolean
    message?: string
}

function runQualityGates(rows: any[], sql: string): QualityCheckResult {
    // Gate 1: Empty result check
    if (!rows || rows.length === 0) {
        return {
            passed: false,
            message: 'Query returned no results. Try adjusting filters or broadening your question.'
        }
    }

    // Gate 2: Excessive result check
    if (rows.length > 10000) {
        return {
            passed: false,
            message: 'Query returned too many results. Please add filters to narrow down your search.'
        }
    }

    // Gate 3: Null metric check (for aggregations)
    if (rows.length === 1) {
        const firstRow = rows[0]
        const values = Object.values(firstRow)
        if (values.every(v => v === null)) {
            return {
                passed: false,
                message: 'All metrics are null. This might indicate no matching data or an aggregation issue.'
            }
        }
    }

    return { passed: true }
}

// ============================================================
// MAIN HANDLER
// ============================================================

export async function POST(req: NextRequest) {
    const startTime = Date.now()

    try {
        const body = await req.json()
        const { question } = body

        if (!question) {
            return NextResponse.json({ error: 'Missing question' }, { status: 400 })
        }

        // ========================================
        // STEP 1: Intent Extraction (LLM)
        // ========================================
        console.log('[Chat] Extracting intent for:', question)
        const intent = await getIntent(question)
        console.log('[Chat] Intent:', JSON.stringify(intent, null, 2))

        let sql = ''
        let result: any
        let usedSelfHealing = false
        let plan: any

        try {
            // ========================================
            // STEP 2: Analytics Plan (Code-driven)
            // ========================================
            console.log('[Chat] Creating analytics plan...')
            plan = await createAnalyticsPlan(intent, question)

            // ========================================
            // STEP 3: Plan Validation
            // ========================================
            const validation = validatePlan(plan)
            if (!validation.valid) {
                console.warn('[Chat] Plan validation warnings:', validation.errors)
            }
            if (validation.warnings.length > 0) {
                console.warn('[Chat] Plan warnings:', validation.warnings)
            }

            // ========================================
            // STEP 4: SQL Generation (AST-based)
            // ========================================
            console.log('[Chat] Compiling SQL...')
            sql = compileSQL(plan)
            console.log('[Chat] Generated SQL:', sql)

            // ========================================
            // STEP 5: Execution
            // ========================================
            console.log('[Chat] Executing query...')
            result = await executeSql(sql)
            console.log('[Chat] Query returned', result.rows?.length, 'rows')

        } catch (err: any) {
            console.log('[Chat] First attempt failed:', err.message)
            usedSelfHealing = true

            // ========================================
            // STEP 6: SQL Self-Healing
            // ========================================
            if (!sql) {
                // Planning failed, can't self-heal
                throw err
            }

            try {
                console.log('[Chat] Attempting SQL self-healing...')
                const fixedSql = await fixSql(sql, err.message)
                sql = fixedSql
                result = await executeSql(fixedSql)
                console.log('[Chat] Self-healing succeeded')
            } catch (retryErr: any) {
                console.error('[Chat] Self-healing failed:', retryErr.message)
                return NextResponse.json({
                    error: `Could not answer question: ${retryErr.message}`,
                    sql,
                    intent
                }, { status: 500 })
            }
        }

        // ========================================
        // STEP 7: Quality Gates
        // ========================================
        const qualityCheck = runQualityGates(result.rows, sql)
        if (!qualityCheck.passed) {
            console.warn('[Chat] Quality gate failed:', qualityCheck.message)
            // Don't fail, but include warning
        }

        // ========================================
        // STEP 8: Visualization
        // ========================================
        console.log('[Chat] Building visualization...')
        const vizSpec = buildVisualizationSpec(plan)
        const annotation = generateAnnotation(plan)
        const title = generateTitle(plan)

        // Build response
        const executionTime = Date.now() - startTime

        return NextResponse.json({
            intent,
            plan: {
                question_type: plan.question_type,
                measures: plan.measures.map((m: any) => m.name),
                dimensions: plan.dimensions.map((d: any) => d.name),
                visualization_hint: plan.visualization_hint
            },
            sql,
            result: {
                rows: result.rows,
                row_count: result.rows?.length || 0,
                columns: result.rows?.length > 0 ? Object.keys(result.rows[0]) : []
            },
            viz: {
                type: vizSpec.type,
                config: {
                    x: vizSpec.x,
                    y: vizSpec.y,
                    color: vizSpec.color,
                    value: vizSpec.value
                },
                title,
                description: annotation
            },
            meta: {
                execution_time_ms: executionTime,
                self_healed: usedSelfHealing,
                quality_warning: qualityCheck.passed ? undefined : qualityCheck.message
            }
        })

    } catch (e: any) {
        console.error('[Chat] Fatal error:', e.message)
        return NextResponse.json({ error: e.message }, { status: 500 })
    }
}
