import { callLLM } from './llmService';
import { buildPromptContext, SYSTEM_PROMPT, USER_PROMPT, FIX_SQL_PROMPT } from '@/lib/prompts';
import { LLMResponseSchema, Intent } from '@/lib/zodSchemas';
import { initMetadataTables } from './metadataService';

export async function getIntent(question: string): Promise<Intent> {
    // Ensure metadata tables exist
    await initMetadataTables();

    // Build context from metadata tables
    const ctx = await buildPromptContext();

    const systemPrompt = SYSTEM_PROMPT(ctx);
    const userPrompt = USER_PROMPT(question);

    const rawResponse = await callLLM(systemPrompt, userPrompt);

    return parseWithRetry(rawResponse, systemPrompt, userPrompt);
}

export async function fixSql(sql: string, error: string): Promise<string> {
    // Get schema info for context
    const ctx = await buildPromptContext();
    const schemaInfo = ctx.datasets.map(d => `${d.table}: ${d.columns.join(', ')}`).join('\n');

    const prompt = FIX_SQL_PROMPT(sql, error, schemaInfo);
    const systemPrompt = "You are a SQL expert. Fix the SQL query for DuckDB. Return ONLY a JSON object with 'fixed_sql' and 'reason' fields.";

    const response = await callLLM(systemPrompt, prompt, false);

    // Try to parse as JSON
    try {
        const json = JSON.parse(response.trim());
        if (json.fixed_sql) {
            return json.fixed_sql;
        }
    } catch {
        // If not JSON, treat as raw SQL
    }

    // Clean up any markdown formatting
    return response
        .trim()
        .replace(/^```sql\n?/i, '')
        .replace(/^```\n?/i, '')
        .replace(/\n?```$/i, '')
        .trim();
}

export async function fixIntent(question: string, previousIntent: Intent, error: string): Promise<Intent> {
    await initMetadataTables();
    const ctx = await buildPromptContext();
    const systemPrompt = SYSTEM_PROMPT(ctx);

    const userPrompt = `User question: ${question}
  
Previous Intent: ${JSON.stringify(previousIntent)}
Error executing SQL generated from this intent: ${error}
  
Please provide a CORRECTED Intent JSON that avoids this error.`;

    const rawResponse = await callLLM(systemPrompt, userPrompt);
    return parseWithRetry(rawResponse, systemPrompt, userPrompt);
}

async function parseWithRetry(rawResponse: string, systemPrompt: string, userPrompt: string): Promise<Intent> {
    try {
        const json = JSON.parse(rawResponse);
        const parsed = LLMResponseSchema.parse(json);
        return parsed.intent;
    } catch (e) {
        console.log("Validation Error, retrying...", e);
        const retryResponse = await callLLM(systemPrompt, userPrompt + "\n\nPrevious response was invalid JSON or schema. Return valid JSON.");
        const jsonRetry = JSON.parse(retryResponse);
        const parsedRetry = LLMResponseSchema.parse(jsonRetry);
        return parsedRetry.intent;
    }
}

