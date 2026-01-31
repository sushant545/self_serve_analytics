/**
 * SQL Builder
 * 
 * Enterprise-grade SQL generation from AnalyticsPlan.
 * Uses staged AST construction - no string concatenation.
 */

import { AnalyticsPlan, MeasurePlan, DimensionPlan, FilterPlan, OrderByPlan } from '@/analytics/plans/analyticsPlan'
import {
    SQLStatement,
    SelectClause,
    FromClause,
    WhereClause,
    GroupByClause,
    OrderByClause,
    LimitClause,
    SelectItem,
    ExpressionNode,
    ColumnNode,
    BinaryOpNode,
    LiteralNode
} from './ast'

// ============================================================
// SQL BUILDER CLASS
// ============================================================

export class SQLBuilder {
    private plan: AnalyticsPlan

    constructor(plan: AnalyticsPlan) {
        this.plan = plan
    }

    // --------------------------------------------------------
    // STAGE 1: FROM CLAUSE
    // --------------------------------------------------------

    private buildFrom(): FromClause {
        return {
            type: 'FROM',
            table: this.plan.dataset,
            alias: undefined,
            joins: undefined
        }
    }

    // --------------------------------------------------------
    // STAGE 2: WHERE CLAUSE
    // --------------------------------------------------------

    private buildWhere(): WhereClause | undefined {
        const conditions: (BinaryOpNode | ExpressionNode)[] = []

        // Add filter conditions
        for (const filter of this.plan.filters) {
            conditions.push(this.buildFilterCondition(filter))
        }

        // Add time range condition
        if (this.plan.time_range) {
            const timeConditions = this.buildTimeRangeConditions()
            conditions.push(...timeConditions)
        }

        if (conditions.length === 0) {
            return undefined
        }

        return {
            type: 'WHERE',
            conditions,
            combinator: 'AND'
        }
    }

    private buildFilterCondition(filter: FilterPlan): BinaryOpNode | ExpressionNode {
        const column: ColumnNode = {
            type: 'COLUMN',
            name: filter.column
        }

        // Handle special operators
        if (filter.operator === 'IS NULL') {
            return {
                type: 'EXPRESSION',
                sql: `${filter.column} IS NULL`
            }
        }

        if (filter.operator === 'IS NOT NULL') {
            return {
                type: 'EXPRESSION',
                sql: `${filter.column} IS NOT NULL`
            }
        }

        if (filter.operator === 'IN' || filter.operator === 'NOT IN') {
            const values = Array.isArray(filter.value) ? filter.value : [filter.value]
            const formattedValues = values.map(v => this.formatLiteral(v)).join(', ')
            return {
                type: 'EXPRESSION',
                sql: `${filter.column} ${filter.operator} (${formattedValues})`
            }
        }

        if (filter.operator === 'BETWEEN') {
            const values = filter.value as (string | number)[]
            return {
                type: 'EXPRESSION',
                sql: `${filter.column} BETWEEN ${this.formatLiteral(values[0])} AND ${this.formatLiteral(values[1])}`
            }
        }

        // Standard binary operators
        return {
            type: 'BINARY_OP',
            left: column,
            operator: filter.operator as any,
            right: {
                type: 'LITERAL',
                value: filter.value as any,
                dataType: typeof filter.value === 'number' ? 'number' : 'string'
            }
        }
    }

    private buildTimeRangeConditions(): ExpressionNode[] {
        const conditions: ExpressionNode[] = []
        const tr = this.plan.time_range!

        if (tr.start) {
            conditions.push({
                type: 'EXPRESSION',
                sql: `${tr.column} >= '${tr.start}'`
            })
        }

        if (tr.end) {
            conditions.push({
                type: 'EXPRESSION',
                sql: `${tr.column} <= '${tr.end}'`
            })
        }

        // Handle relative time ranges
        if (tr.relative) {
            const relativeExpr = this.buildRelativeTimeExpression(tr.column, tr.relative)
            if (relativeExpr) {
                conditions.push(relativeExpr)
            }
        }

        return conditions
    }

    private buildRelativeTimeExpression(column: string, relative: string): ExpressionNode | null {
        const now = "CURRENT_DATE"

        switch (relative) {
            case 'today':
                return { type: 'EXPRESSION', sql: `DATE(${column}) = ${now}` }
            case 'yesterday':
                return { type: 'EXPRESSION', sql: `DATE(${column}) = ${now} - INTERVAL '1 day'` }
            case 'last_7_days':
                return { type: 'EXPRESSION', sql: `${column} >= ${now} - INTERVAL '7 days'` }
            case 'last_30_days':
                return { type: 'EXPRESSION', sql: `${column} >= ${now} - INTERVAL '30 days'` }
            case 'last_90_days':
                return { type: 'EXPRESSION', sql: `${column} >= ${now} - INTERVAL '90 days'` }
            case 'this_month':
                return { type: 'EXPRESSION', sql: `DATE_TRUNC('month', ${column}) = DATE_TRUNC('month', ${now})` }
            case 'this_year':
                return { type: 'EXPRESSION', sql: `DATE_TRUNC('year', ${column}) = DATE_TRUNC('year', ${now})` }
            default:
                return null
        }
    }

    // --------------------------------------------------------
    // STAGE 3: SELECT CLAUSE (Aggregates + Dimensions)
    // --------------------------------------------------------

    private buildSelect(): SelectClause {
        const columns: SelectItem[] = []

        // Add dimension columns first
        for (const dim of this.plan.dimensions) {
            const expr = dim.expression || dim.column
            columns.push({
                type: 'EXPRESSION',
                sql: expr,
                alias: dim.alias,
                isAggregate: false
            })
        }

        // Add measure columns
        for (const measure of this.plan.measures) {
            columns.push({
                type: 'EXPRESSION',
                sql: measure.expression,
                alias: measure.alias,
                isAggregate: true
            })
        }

        // If no columns specified (exploration), select all
        if (columns.length === 0) {
            columns.push({
                type: 'EXPRESSION',
                sql: '*',
                isAggregate: false
            })
        }

        return {
            type: 'SELECT',
            distinct: false,
            columns
        }
    }

    // --------------------------------------------------------
    // STAGE 4: GROUP BY CLAUSE
    // --------------------------------------------------------

    private buildGroupBy(): GroupByClause | undefined {
        // Only group if we have both dimensions and measures
        if (this.plan.dimensions.length === 0 || this.plan.measures.length === 0) {
            return undefined
        }

        const columns = this.plan.dimensions.map(dim => ({
            type: 'EXPRESSION' as const,
            sql: dim.expression || dim.column
        }))

        return {
            type: 'GROUP_BY',
            columns
        }
    }

    // --------------------------------------------------------
    // STAGE 5: ORDER BY CLAUSE
    // --------------------------------------------------------

    private buildOrderBy(): OrderByClause | undefined {
        if (this.plan.order_by.length === 0) {
            return undefined
        }

        const items = this.plan.order_by.map(o => ({
            column: {
                type: 'EXPRESSION' as const,
                sql: o.column
            },
            direction: o.direction,
            nulls: o.nulls
        }))

        return {
            type: 'ORDER_BY',
            items
        }
    }

    // --------------------------------------------------------
    // STAGE 6: LIMIT CLAUSE
    // --------------------------------------------------------

    private buildLimit(): LimitClause | undefined {
        if (!this.plan.limit) {
            return undefined
        }

        return {
            type: 'LIMIT',
            limit: this.plan.limit
        }
    }

    // --------------------------------------------------------
    // ASSEMBLY
    // --------------------------------------------------------

    private assembleAST(): SQLStatement {
        return {
            select: this.buildSelect(),
            from: this.buildFrom(),
            where: this.buildWhere(),
            groupBy: this.buildGroupBy(),
            orderBy: this.buildOrderBy(),
            limit: this.buildLimit()
        }
    }

    // --------------------------------------------------------
    // STRINGIFY
    // --------------------------------------------------------

    private stringify(ast: SQLStatement): string {
        const parts: string[] = []

        // SELECT
        const selectCols = ast.select.columns.map(col => {
            if (col.type === 'EXPRESSION') {
                const expr = col as ExpressionNode
                return expr.alias ? `${expr.sql} AS ${expr.alias}` : expr.sql
            }
            return '*'
        })
        parts.push(`SELECT ${ast.select.distinct ? 'DISTINCT ' : ''}${selectCols.join(', ')}`)

        // FROM
        parts.push(`FROM ${ast.from.table}${ast.from.alias ? ` AS ${ast.from.alias}` : ''}`)

        // WHERE
        if (ast.where && ast.where.conditions.length > 0) {
            const whereClauses = ast.where.conditions.map(c => {
                if (c.type === 'EXPRESSION') {
                    return (c as ExpressionNode).sql
                }
                if (c.type === 'BINARY_OP') {
                    const bop = c as BinaryOpNode
                    const left = this.stringifyOperand(bop.left)
                    const right = this.stringifyOperand(bop.right)
                    return `${left} ${bop.operator} ${right}`
                }
                return ''
            }).filter(Boolean)

            parts.push(`WHERE ${whereClauses.join(` ${ast.where.combinator} `)}`)
        }

        // GROUP BY
        if (ast.groupBy && ast.groupBy.columns.length > 0) {
            const groupCols = ast.groupBy.columns.map(c =>
                c.type === 'EXPRESSION' ? (c as ExpressionNode).sql : ''
            ).filter(Boolean)
            parts.push(`GROUP BY ${groupCols.join(', ')}`)
        }

        // ORDER BY
        if (ast.orderBy && ast.orderBy.items.length > 0) {
            const orderItems = ast.orderBy.items.map(item => {
                const col = item.column.type === 'EXPRESSION'
                    ? (item.column as ExpressionNode).sql
                    : ''
                return `${col} ${item.direction}${item.nulls ? ` NULLS ${item.nulls}` : ''}`
            })
            parts.push(`ORDER BY ${orderItems.join(', ')}`)
        }

        // LIMIT
        if (ast.limit) {
            parts.push(`LIMIT ${ast.limit.limit}`)
        }

        return parts.join('\n')
    }

    private stringifyOperand(operand: any): string {
        if (operand.type === 'COLUMN') {
            return (operand as ColumnNode).name
        }
        if (operand.type === 'LITERAL') {
            return this.formatLiteral((operand as LiteralNode).value)
        }
        if (operand.type === 'EXPRESSION') {
            return (operand as ExpressionNode).sql
        }
        if (Array.isArray(operand)) {
            return `(${operand.map(o => this.stringifyOperand(o)).join(', ')})`
        }
        return String(operand)
    }

    private formatLiteral(value: any): string {
        if (value === null) return 'NULL'
        if (typeof value === 'number') return String(value)
        if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
        // Escape single quotes for strings
        return `'${String(value).replace(/'/g, "''")}'`
    }

    // --------------------------------------------------------
    // PUBLIC API
    // --------------------------------------------------------

    /**
     * Build complete SQL statement from plan.
     */
    public build(): string {
        const ast = this.assembleAST()
        return this.stringify(ast)
    }

    /**
     * Get the AST without stringifying.
     */
    public getAST(): SQLStatement {
        return this.assembleAST()
    }
}

// ============================================================
// CONVENIENCE FUNCTION
// ============================================================

/**
 * Compile AnalyticsPlan to SQL string.
 */
export function compileSQL(plan: AnalyticsPlan): string {
    const builder = new SQLBuilder(plan)
    return builder.build()
}
