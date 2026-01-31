/**
 * SQL Abstract Syntax Tree (AST)
 * 
 * Structured representation of SQL queries.
 * Enables safe, composable SQL generation without string concatenation.
 */

// ============================================================
// BASE NODE TYPE
// ============================================================

export type SQLNodeType =
    | 'SELECT'
    | 'FROM'
    | 'JOIN'
    | 'WHERE'
    | 'GROUP_BY'
    | 'HAVING'
    | 'ORDER_BY'
    | 'LIMIT'
    | 'WINDOW'
    | 'CTE'
    | 'EXPRESSION'
    | 'COLUMN'
    | 'LITERAL'
    | 'FUNCTION'
    | 'BINARY_OP'
    | 'CASE'

// ============================================================
// COLUMN NODE
// ============================================================

export interface ColumnNode {
    type: 'COLUMN'

    /** Table alias (optional) */
    table?: string

    /** Column name */
    name: string

    /** Output alias */
    alias?: string
}

// ============================================================
// LITERAL NODE
// ============================================================

export interface LiteralNode {
    type: 'LITERAL'

    /** Literal value */
    value: string | number | boolean | null

    /** Data type hint */
    dataType?: 'string' | 'number' | 'boolean' | 'date' | 'null'
}

// ============================================================
// EXPRESSION NODE
// ============================================================

export interface ExpressionNode {
    type: 'EXPRESSION'

    /** Raw SQL expression */
    sql: string

    /** Output alias */
    alias?: string

    /** Whether this is an aggregate expression */
    isAggregate?: boolean
}

// ============================================================
// FUNCTION NODE
// ============================================================

export interface FunctionNode {
    type: 'FUNCTION'

    /** Function name (e.g., 'SUM', 'DATE_TRUNC') */
    name: string

    /** Function arguments */
    args: (ColumnNode | LiteralNode | ExpressionNode | FunctionNode)[]

    /** Output alias */
    alias?: string

    /** Whether this is an aggregate function */
    isAggregate?: boolean
}

// ============================================================
// BINARY OPERATION NODE
// ============================================================

export type BinaryOperator =
    | '=' | '!=' | '<>'
    | '>' | '<' | '>=' | '<='
    | 'AND' | 'OR'
    | '+' | '-' | '*' | '/'
    | 'LIKE' | 'ILIKE'
    | 'IN' | 'NOT IN'
    | 'BETWEEN'
    | 'IS' | 'IS NOT'

export interface BinaryOpNode {
    type: 'BINARY_OP'

    /** Left operand */
    left: ColumnNode | LiteralNode | ExpressionNode | FunctionNode

    /** Operator */
    operator: BinaryOperator

    /** Right operand */
    right: ColumnNode | LiteralNode | ExpressionNode | FunctionNode | LiteralNode[]
}

// ============================================================
// CASE NODE
// ============================================================

export interface CaseWhen {
    condition: BinaryOpNode | ExpressionNode
    result: ColumnNode | LiteralNode | ExpressionNode
}

export interface CaseNode {
    type: 'CASE'

    /** WHEN clauses */
    when: CaseWhen[]

    /** ELSE clause */
    else?: ColumnNode | LiteralNode | ExpressionNode

    /** Output alias */
    alias?: string
}

// ============================================================
// WINDOW FUNCTION NODE
// ============================================================

export interface WindowNode {
    type: 'WINDOW'

    /** Aggregate function */
    function: FunctionNode

    /** PARTITION BY columns */
    partitionBy?: ColumnNode[]

    /** ORDER BY columns */
    orderBy?: { column: ColumnNode; direction: 'ASC' | 'DESC' }[]

    /** Frame specification */
    frame?: {
        type: 'ROWS' | 'RANGE'
        start: 'UNBOUNDED PRECEDING' | 'CURRENT ROW' | number
        end?: 'UNBOUNDED FOLLOWING' | 'CURRENT ROW' | number
    }

    /** Output alias */
    alias?: string
}

// ============================================================
// SELECT CLAUSE
// ============================================================

export type SelectItem = ColumnNode | ExpressionNode | FunctionNode | WindowNode | CaseNode

export interface SelectClause {
    type: 'SELECT'

    /** Whether to use DISTINCT */
    distinct?: boolean

    /** Selected columns/expressions */
    columns: SelectItem[]
}

// ============================================================
// FROM CLAUSE
// ============================================================

export type JoinType = 'INNER' | 'LEFT' | 'RIGHT' | 'FULL' | 'CROSS'

export interface JoinClause {
    type: 'JOIN'

    /** Join type */
    joinType: JoinType

    /** Table to join */
    table: string

    /** Table alias */
    alias?: string

    /** Join condition */
    on?: BinaryOpNode | ExpressionNode
}

export interface FromClause {
    type: 'FROM'

    /** Main table name */
    table: string

    /** Table alias */
    alias?: string

    /** Join clauses */
    joins?: JoinClause[]
}

// ============================================================
// WHERE CLAUSE
// ============================================================

export interface WhereClause {
    type: 'WHERE'

    /** Filter conditions */
    conditions: (BinaryOpNode | ExpressionNode)[]

    /** How conditions are combined */
    combinator: 'AND' | 'OR'
}

// ============================================================
// GROUP BY CLAUSE
// ============================================================

export interface GroupByClause {
    type: 'GROUP_BY'

    /** Columns to group by */
    columns: (ColumnNode | ExpressionNode)[]
}

// ============================================================
// HAVING CLAUSE
// ============================================================

export interface HavingClause {
    type: 'HAVING'

    /** Having conditions (aggregate filters) */
    conditions: (BinaryOpNode | ExpressionNode)[]
}

// ============================================================
// ORDER BY CLAUSE
// ============================================================

export interface OrderByItem {
    column: ColumnNode | ExpressionNode
    direction: 'ASC' | 'DESC'
    nulls?: 'FIRST' | 'LAST'
}

export interface OrderByClause {
    type: 'ORDER_BY'

    /** Order by items */
    items: OrderByItem[]
}

// ============================================================
// LIMIT CLAUSE
// ============================================================

export interface LimitClause {
    type: 'LIMIT'

    /** Maximum rows to return */
    limit: number

    /** Offset (optional) */
    offset?: number
}

// ============================================================
// COMMON TABLE EXPRESSION (CTE)
// ============================================================

export interface CTEClause {
    type: 'CTE'

    /** CTE name */
    name: string

    /** CTE query (nested SQLStatement) */
    query: SQLStatement
}

// ============================================================
// COMPLETE SQL STATEMENT
// ============================================================

export interface SQLStatement {
    /** Common Table Expressions (WITH clause) */
    ctes?: CTEClause[]

    /** SELECT clause */
    select: SelectClause

    /** FROM clause */
    from: FromClause

    /** WHERE clause (optional) */
    where?: WhereClause

    /** GROUP BY clause (optional) */
    groupBy?: GroupByClause

    /** HAVING clause (optional) */
    having?: HavingClause

    /** ORDER BY clause (optional) */
    orderBy?: OrderByClause

    /** LIMIT clause (optional) */
    limit?: LimitClause
}

// ============================================================
// HELPER TYPE GUARDS
// ============================================================

export function isColumnNode(node: any): node is ColumnNode {
    return node?.type === 'COLUMN'
}

export function isExpressionNode(node: any): node is ExpressionNode {
    return node?.type === 'EXPRESSION'
}

export function isFunctionNode(node: any): node is FunctionNode {
    return node?.type === 'FUNCTION'
}

export function isLiteralNode(node: any): node is LiteralNode {
    return node?.type === 'LITERAL'
}
