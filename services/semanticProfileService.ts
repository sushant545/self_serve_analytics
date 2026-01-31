import { callLLM } from './llmService';
import { getColumns, registerSemanticColumn, ColumnMeta } from './metadataService';

export async function triggerSemanticProfiling(datasetId: string, tableName: string) {
    // Run asynchronously to not block the upload response
    // using setImmediate or setTimeout to detach from the request cycle
    setTimeout(async () => {
        console.log(`[SemanticProfile] Starting profiling for ${tableName} (${datasetId})`);
        try {
            const columns = await getColumns(datasetId);

            // Process columns in batches or sequentially
            // For now, sequentially to avoid rate limits
            for (const col of columns) {
                await profileColumn(col);
            }

            console.log(`[SemanticProfile] Completed profiling for ${tableName}`);
        } catch (error) {
            console.error(`[SemanticProfile] Failed for ${tableName}`, error);
        }
    }, 100);
}

async function profileColumn(col: ColumnMeta) {
    const prompt = `
    Analyze the following database column and provide semantic metadata.
    
    Column Name: ${col.column_name}
    Data Type: ${col.data_type}
    Sample Values: ${col.sample_values || 'N/A'}
    Min Value: ${col.min_value}
    Max Value: ${col.max_value}
    Distinct Count: ${col.distinct_count}

    Return a JSON object with:
    1. semantic_type: One of "measure" (numeric metrics), "dimension" (categorical/text), "identifier" (IDs/Keys), "time" (dates).
    2. business_name: A human-readable business friendly name (e.g., "order_amt" -> "Order Amount").
    3. confidence_score: A number between 0.0 and 1.0 indicating confidence in this classification.
    4. description: A brief 1-sentence explanation of what this column represents.
    `;

    try {
        const result = await callLLM(
            "You are a Data Architect. Analyze the column and strictly return JSON.",
            prompt,
            true
        );

        const parsed = JSON.parse(result);

        await registerSemanticColumn({
            dataset_id: col.dataset_id,
            column_name: col.column_name,
            semantic_type: parsed.semantic_type || 'dimension', // fallback
            business_name: parsed.business_name || col.column_name,
            confidence_score: parsed.confidence_score || 0.5,
            description: parsed.description || 'Auto-generated description'
        });

        // Add small delay to respect rate limits if needed
        await new Promise(r => setTimeout(r, 200));

    } catch (e) {
        console.error(`[SemanticProfile] Error profiling column ${col.column_name}:`, e);
    }
}
