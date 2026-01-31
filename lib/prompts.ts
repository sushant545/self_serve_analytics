/**
 * LLM Prompts
 * 
 * Updated prompts for the intent extraction layer.
 * LLM provides linguistic understanding only - analytical reasoning is code-driven.
 */

import { getSchemaContext } from '@/analytics/planner'
import { SchemaContext } from '@/analytics/plans/analyticsPlan'

// ============================================================
// PROMPT CONTEXT BUILDER
// ============================================================

export interface PromptContext {
  datasets: Array<{ name: string; table: string; columns: string[] }>
  measures: Array<{ name: string; expression: string }>
  dimensions: string[]
}

/**
 * Build prompt context from metadata.
 */
export async function buildPromptContext(): Promise<PromptContext> {
  const context = await getSchemaContext()

  return {
    datasets: context.tables.map(t => ({
      name: t.name,
      table: t.name,
      columns: t.columns.map(c => `${c.name} (${c.type})`)
    })),
    measures: context.measures.map(m => ({
      name: m.name,
      expression: m.expression
    })),
    dimensions: context.dimensions.map(d => d.name)
  }
}

// ============================================================
// SYSTEM PROMPT
// ============================================================

export const SYSTEM_PROMPT = (ctx: PromptContext) => `
You are a query intent classifier. Your ONLY job is to classify user questions into structured intent objects.

# Available Data
${ctx.datasets.map(d => `- ${d.table}: ${d.columns.join(', ')}`).join('\n')}

# Available Measures
${ctx.measures.map(m => `- ${m.name} = ${m.expression}`).join('\n')}

# Available Dimensions
${ctx.dimensions.join(', ')}

# Question Types
- kpi: Single value questions ("What is total revenue?", "How many orders?")
- trend: Time series ("Revenue by month", "Orders over time")
- comparison: Compare across categories ("Revenue by region", "Sales by product")
- ranking: Top/Bottom N ("Top 5 products", "Worst regions")
- distribution: Frequency analysis ("Order distribution by price")
- exploration: Show raw data ("Show me some data", "Sample orders")

# Output Format (STRICT JSON)
{
  "intent": {
    "question_type": "kpi|trend|comparison|ranking|distribution|exploration",
    "target_metric": "metric_name",
    "dataset": "table_name",
    "group_by": ["dimension1", "dimension2"],
    "time_grain": "day|week|month|quarter|year",
    "filters": [{"column": "col", "operator": "=|>|<|IN", "value": "val"}],
    "order_by": {"column": "col", "direction": "ASC|DESC"},
    "limit": 10
  }
}

# Critical Rules
1. ALWAYS classify into one of the question types
2. For "most", "top", "best", "highest" → use ranking with limit
3. For "trend", "over time", "by month" → use trend with time_grain
4. For "total", "how many", "what is" → use kpi
5. For "by region", "by category" → use comparison
6. Return ONLY valid JSON. No explanations.

# Examples
Q: "Top 5 products by revenue"
→ { "intent": { "question_type": "ranking", "target_metric": "revenue", "group_by": ["product"], "order_by": {"column": "revenue", "direction": "DESC"}, "limit": 5 }}

Q: "Total revenue"
→ { "intent": { "question_type": "kpi", "target_metric": "revenue" }}

Q: "Revenue by month"
→ { "intent": { "question_type": "trend", "target_metric": "revenue", "time_grain": "month" }}

Q: "Orders by region"
→ { "intent": { "question_type": "comparison", "target_metric": "row_count", "group_by": ["region"] }}
`

export const USER_PROMPT = (question: string) => `User question: ${question}`

// ============================================================
// SQL REPAIR PROMPT
// ============================================================

export const FIX_SQL_PROMPT = (sql: string, error: string, schema: string) => `
The following SQL query failed:
\`\`\`sql
${sql}
\`\`\`

Error: ${error}

Available schema:
${schema}

Return ONLY a JSON object in this format:
{
  "fixed_sql": "corrected SQL query here",
  "reason": "brief explanation of fix"
}

Common fixes:
- Column name typos → check schema
- Invalid aggregation → add proper GROUP BY
- Syntax errors → fix DuckDB syntax
- Missing aliases → add AS clauses
`
