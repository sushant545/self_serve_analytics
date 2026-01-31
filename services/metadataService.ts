import { run, getDb } from './duckdbService';
import crypto from 'crypto';

// Polyfill for BigInt serialization
(BigInt.prototype as any).toJSON = function () {
    const val = Number(this);
    return Number.isSafeInteger(val) ? val : this.toString();
};

// ============================================================
// METADATA TABLE INITIALIZATION
// ============================================================

/**
 * Initialize all metadata tables in DuckDB.
 * Should be called on app startup.
 */
export async function initMetadataTables(): Promise<void> {
    const ddl = `
        -- Datasets registry
        CREATE TABLE IF NOT EXISTS _meta_datasets (
            id VARCHAR PRIMARY KEY,
            name VARCHAR,
            source_type VARCHAR,
            table_name VARCHAR,
            row_count INTEGER,
            created_at TIMESTAMP
        );

        -- Column metadata
        CREATE TABLE IF NOT EXISTS _meta_columns (
            id VARCHAR PRIMARY KEY,
            dataset_id VARCHAR,
            column_name VARCHAR,
            data_type VARCHAR,
            nullable BOOLEAN DEFAULT TRUE,
            distinct_count INTEGER,
            min_value VARCHAR,
            max_value VARCHAR,
            sample_values VARCHAR
        );

        -- Semantic entities (business objects)
        CREATE TABLE IF NOT EXISTS _meta_entities (
            id VARCHAR PRIMARY KEY,
            entity_name VARCHAR,
            dataset_id VARCHAR,
            table_name VARCHAR,
            description VARCHAR
        );

        -- Semantic measures (aggregations)
        CREATE TABLE IF NOT EXISTS _meta_measures (
            id VARCHAR PRIMARY KEY,
            name VARCHAR,
            dataset_id VARCHAR,
            expression_sql VARCHAR,
            description VARCHAR
        );

        -- Semantic dimensions (group-by columns)
        CREATE TABLE IF NOT EXISTS _meta_dimensions (
            id VARCHAR PRIMARY KEY,
            name VARCHAR,
            dataset_id VARCHAR,
            column_name VARCHAR,
            description VARCHAR
        );

        -- AI Semantic Profiling Results
        CREATE TABLE IF NOT EXISTS _meta_semantic_columns (
            id VARCHAR PRIMARY KEY,
            dataset_id VARCHAR,
            column_name VARCHAR,
            semantic_type VARCHAR,
            business_name VARCHAR,
            confidence_score DOUBLE,
            description VARCHAR,
            ai_description VARCHAR,
            user_description VARCHAR,
            final_description VARCHAR
        );
    `;

    // DuckDB doesn't support multiple statements in one call, split them
    const statements = ddl.split(';').filter(s => s.trim().length > 0);
    for (const stmt of statements) {
        await run(stmt);
    }

    // MIGRATION: Ensure new columns exist (CREATE TABLE IF NOT EXISTS doesn't update schema)
    const migrations = [
        "ALTER TABLE _meta_semantic_columns ADD COLUMN ai_description VARCHAR",
        "ALTER TABLE _meta_semantic_columns ADD COLUMN user_description VARCHAR",
        "ALTER TABLE _meta_semantic_columns ADD COLUMN final_description VARCHAR"
    ];

    for (const sql of migrations) {
        try {
            await run(sql);
        } catch (e: any) {
            // Ignore error if column already exists
            // DuckDB error usually contains "Catalog Error: Column with name ... already exists"
        }
    }

    console.log('[Metadata] Tables initialized & Migrated');
}

// ============================================================
// DATASET OPERATIONS
// ============================================================

export interface DatasetMeta {
    id: string;
    name: string;
    source_type: 'csv' | 'postgres';
    table_name: string;
    row_count: number;
    created_at: string;
}

export async function registerDataset(meta: Omit<DatasetMeta, 'id' | 'created_at'>): Promise<string> {
    const id = crypto.randomUUID();
    const created_at = new Date().toISOString();

    // First, try to delete any existing entry with the same table_name
    try {
        await run(`DELETE FROM _meta_datasets WHERE table_name = '${meta.table_name}'`);
    } catch (e) {
        // Ignore if no rows to delete
    }

    await run(`
        INSERT INTO _meta_datasets (id, name, source_type, table_name, row_count, created_at)
        VALUES ('${id}', '${meta.name}', '${meta.source_type}', '${meta.table_name}', ${meta.row_count}, '${created_at}')
    `);

    return id;
}

export async function getDatasets(): Promise<DatasetMeta[]> {
    const result = await run('SELECT * FROM _meta_datasets ORDER BY created_at DESC');
    return result.rows as DatasetMeta[];
}

export async function getDatasetByTable(tableName: string): Promise<DatasetMeta | null> {
    const result = await run(`SELECT * FROM _meta_datasets WHERE table_name = '${tableName}'`);
    return result.rows[0] as DatasetMeta || null;
}

export async function getDatasetById(id: string): Promise<DatasetMeta | null> {
    const result = await run(`SELECT * FROM _meta_datasets WHERE id = '${id}'`);
    return result.rows[0] as DatasetMeta || null;
}

export async function removeDataset(datasetId: string): Promise<void> {
    // 1. Get table name to drop it
    const datasets = await run(`SELECT table_name FROM _meta_datasets WHERE id = '${datasetId}'`);
    if (datasets.rows.length > 0) {
        const tableName = datasets.rows[0].table_name;
        // Drop table from DuckDB
        try {
            await run(`DROP TABLE IF EXISTS ${tableName}`);
        } catch (e) {
            console.warn(`Failed to drop table ${tableName}`, e);
        }
    }

    // 2. Clear metadata
    await run(`DELETE FROM _meta_datasets WHERE id = '${datasetId}'`);
    await run(`DELETE FROM _meta_columns WHERE dataset_id = '${datasetId}'`);
    await run(`DELETE FROM _meta_entities WHERE dataset_id = '${datasetId}'`);
    await run(`DELETE FROM _meta_measures WHERE dataset_id = '${datasetId}'`);
    await run(`DELETE FROM _meta_dimensions WHERE dataset_id = '${datasetId}'`);
}

// ============================================================
// COLUMN OPERATIONS
// ============================================================

export interface ColumnMeta {
    id: string;
    dataset_id: string;
    column_name: string;
    data_type: string;
    nullable: boolean;
    distinct_count: number;
    min_value: string | null;
    max_value: string | null;
    sample_values: string | null;
}

export async function registerColumn(meta: Omit<ColumnMeta, 'id'>): Promise<string> {
    const id = crypto.randomUUID();
    const minVal = meta.min_value ? `'${String(meta.min_value).replace(/'/g, "''")}'` : 'NULL';
    const maxVal = meta.max_value ? `'${String(meta.max_value).replace(/'/g, "''")}'` : 'NULL';
    const samples = meta.sample_values ? `'${meta.sample_values.replace(/'/g, "''")}'` : 'NULL';

    await run(`
        INSERT INTO _meta_columns (id, dataset_id, column_name, data_type, nullable, distinct_count, min_value, max_value, sample_values)
        VALUES ('${id}', '${meta.dataset_id}', '${meta.column_name}', '${meta.data_type}', ${meta.nullable}, ${meta.distinct_count}, ${minVal}, ${maxVal}, ${samples})
    `);

    return id;
}

export async function getColumns(datasetId: string): Promise<ColumnMeta[]> {
    const result = await run(`SELECT * FROM _meta_columns WHERE dataset_id = '${datasetId}'`);
    return result.rows as ColumnMeta[];
}

export async function getAllColumns(): Promise<ColumnMeta[]> {
    const result = await run('SELECT * FROM _meta_columns');
    return result.rows as ColumnMeta[];
}

// ============================================================
// SEMANTIC ENTITY OPERATIONS
// ============================================================

export interface EntityMeta {
    id: string;
    entity_name: string;
    dataset_id: string;
    table_name: string;
    description: string;
}

export async function registerEntity(meta: Omit<EntityMeta, 'id'>): Promise<string> {
    const id = crypto.randomUUID();
    const desc = meta.description.replace(/'/g, "''");

    await run(`
        INSERT INTO _meta_entities (id, entity_name, dataset_id, table_name, description)
        VALUES ('${id}', '${meta.entity_name}', '${meta.dataset_id}', '${meta.table_name}', '${desc}')
    `);

    return id;
}

export async function getEntities(): Promise<EntityMeta[]> {
    const result = await run('SELECT * FROM _meta_entities');
    return result.rows as EntityMeta[];
}

// ============================================================
// SEMANTIC MEASURE OPERATIONS
// ============================================================

export interface MeasureMeta {
    id: string;
    name: string;
    dataset_id: string;
    expression_sql: string;
    description: string;
}

export async function registerMeasure(meta: Omit<MeasureMeta, 'id'>): Promise<string> {
    const id = crypto.randomUUID();
    const expr = meta.expression_sql.replace(/'/g, "''");
    const desc = meta.description.replace(/'/g, "''");

    await run(`
        INSERT INTO _meta_measures (id, name, dataset_id, expression_sql, description)
        VALUES ('${id}', '${meta.name}', '${meta.dataset_id}', '${expr}', '${desc}')
    `);

    return id;
}

export async function getMeasures(): Promise<MeasureMeta[]> {
    const result = await run('SELECT * FROM _meta_measures');
    return result.rows as MeasureMeta[];
}

export async function getMeasureByName(name: string): Promise<MeasureMeta | null> {
    const result = await run(`SELECT * FROM _meta_measures WHERE name = '${name}'`);
    return result.rows[0] as MeasureMeta || null;
}

// ============================================================
// SEMANTIC DIMENSION OPERATIONS
// ============================================================

export interface DimensionMeta {
    id: string;
    name: string;
    dataset_id: string;
    column_name: string;
    description: string;
}

export async function registerDimension(meta: Omit<DimensionMeta, 'id'>): Promise<string> {
    const id = crypto.randomUUID();
    const desc = meta.description.replace(/'/g, "''");

    await run(`
        INSERT INTO _meta_dimensions (id, name, dataset_id, column_name, description)
        VALUES ('${id}', '${meta.name}', '${meta.dataset_id}', '${meta.column_name}', '${desc}')
    `);

    return id;
}

export async function getDimensions(): Promise<DimensionMeta[]> {
    const result = await run('SELECT * FROM _meta_dimensions');
    return result.rows as DimensionMeta[];
}

export async function getDimensionByName(name: string): Promise<DimensionMeta | null> {
    const result = await run(`SELECT * FROM _meta_dimensions WHERE name = '${name}'`);
    return result.rows[0] as DimensionMeta || null;
}

// ============================================================
// SEMANTIC AUTO-SEEDING
// ============================================================

const NUMERIC_TYPES = ['INTEGER', 'BIGINT', 'DOUBLE', 'FLOAT', 'DECIMAL', 'NUMERIC', 'REAL', 'HUGEINT', 'SMALLINT', 'TINYINT'];
const DATE_TYPES = ['DATE', 'TIMESTAMP', 'TIMESTAMPTZ', 'TIME'];

/**
 * Auto-generate semantic layer from column metadata.
 * - Creates entity for the dataset
 * - Creates measures for numeric columns (SUM, AVG, COUNT)
 * - Creates dimensions for text/categorical columns
 */
export async function autoSeedSemantics(datasetId: string, tableName: string, columns: ColumnMeta[]): Promise<void> {
    // Create entity
    await registerEntity({
        entity_name: tableName,
        dataset_id: datasetId,
        table_name: tableName,
        description: `Auto-generated entity for ${tableName}`
    });

    for (const col of columns) {
        const colType = col.data_type.toUpperCase();
        const colName = col.column_name;

        // Numeric columns → measures
        if (NUMERIC_TYPES.some(t => colType.includes(t))) {
            // SUM
            await registerMeasure({
                name: `total_${colName}`,
                dataset_id: datasetId,
                expression_sql: `SUM(${colName})`,
                description: `Total of ${colName}`
            });

            // AVG
            await registerMeasure({
                name: `avg_${colName}`,
                dataset_id: datasetId,
                expression_sql: `AVG(${colName})`,
                description: `Average of ${colName}`
            });

            // COUNT (distinct)
            await registerMeasure({
                name: `count_${colName}`,
                dataset_id: datasetId,
                expression_sql: `COUNT(DISTINCT ${colName})`,
                description: `Count of distinct ${colName}`
            });
        }
        // Date columns → dimensions
        else if (DATE_TYPES.some(t => colType.includes(t))) {
            await registerDimension({
                name: colName,
                dataset_id: datasetId,
                column_name: colName,
                description: `Date dimension: ${colName}`
            });
        }
        // Text/other → dimensions (if low cardinality is preferred, but we add all for now)
        else {
            await registerDimension({
                name: colName,
                dataset_id: datasetId,
                column_name: colName,
                description: `Dimension: ${colName}`
            });
        }
    }

    // Always add row count measure
    await registerMeasure({
        name: 'row_count',
        dataset_id: datasetId,
        expression_sql: 'COUNT(*)',
        description: 'Total number of rows'
    });

    console.log(`[Metadata] Auto-seeded semantics for ${tableName}`);
}

// ============================================================
// AI SEMANTIC PROFILING OPERATIONS
// ============================================================

export interface SemanticColumnMeta {
    id: string;
    dataset_id: string;
    column_name: string;
    semantic_type: 'dimension' | 'measure' | 'identifier' | 'time';
    business_name: string;
    confidence_score: number;
    description: string;
    ai_description?: string;
    user_description?: string;
    final_description?: string;
}

export async function registerSemanticColumn(meta: Omit<SemanticColumnMeta, 'id'>): Promise<string> {
    const id = crypto.randomUUID();
    const desc = meta.description.replace(/'/g, "''");
    const businessName = meta.business_name.replace(/'/g, "''");

    // Default final description to AI description if user description is not present
    const aiDesc = desc; // Basic mapped description from before
    const finalDesc = aiDesc;

    // Delete existing entry for this column if exists (upsert logic)
    // NOTE: This simple delete causes loss of user_description if re-run.
    // Ideally we check if it exists first.
    let existingUserDesc = null;
    try {
        const existing = await run(`SELECT user_description FROM _meta_semantic_columns WHERE dataset_id = '${meta.dataset_id}' AND column_name = '${meta.column_name}'`);
        if (existing.rows.length > 0 && existing.rows[0].user_description) {
            existingUserDesc = existing.rows[0].user_description;
        }
    } catch (e) {
        // ignore
    }

    try {
        await run(`DELETE FROM _meta_semantic_columns WHERE dataset_id = '${meta.dataset_id}' AND column_name = '${meta.column_name}'`);
    } catch (e) {
        // Ignore
    }

    const userDescVal = existingUserDesc ? `'${existingUserDesc.replace(/'/g, "''")}'` : 'NULL';
    const finalDescVal = existingUserDesc ? userDescVal : `'${finalDesc}'`;

    await run(`
        INSERT INTO _meta_semantic_columns (id, dataset_id, column_name, semantic_type, business_name, confidence_score, description, ai_description, user_description, final_description)
        VALUES ('${id}', '${meta.dataset_id}', '${meta.column_name}', '${meta.semantic_type}', '${businessName}', ${meta.confidence_score}, '${desc}', '${aiDesc}', ${userDescVal}, ${finalDescVal})
    `);

    return id;
}

export async function overrideSemanticDescription(datasetId: string, columnName: string, userDescription: string): Promise<void> {
    const userDesc = userDescription.replace(/'/g, "''");

    // Updates both user_description and final_description
    // We assume the row exists because the UI typically shows existing metadata
    const sql = `
        UPDATE _meta_semantic_columns 
        SET user_description = '${userDesc}',
            final_description = '${userDesc}'
        WHERE dataset_id = '${datasetId}' AND column_name = '${columnName}'
    `;

    await run(sql);
}

export async function getSemanticColumns(datasetId: string): Promise<SemanticColumnMeta[]> {
    try {
        const result = await run(`SELECT * FROM _meta_semantic_columns WHERE dataset_id = '${datasetId}'`);
        return result.rows as SemanticColumnMeta[];
    } catch (e) {
        // Table might not exist yet
        return [];
    }
}

// ============================================================
// UTILITY: Extract column stats from a table
// ============================================================

export async function extractColumnStats(tableName: string): Promise<Array<{
    column_name: string;
    data_type: string;
    distinct_count: number;
    min_value: string | null;
    max_value: string | null;
}>> {
    // Get column info using DESCRIBE
    const descResult = await run(`DESCRIBE ${tableName}`);

    const stats = [];
    for (const row of descResult.rows) {
        const colName = row.column_name || row.name;
        const colType = row.column_type || row.type;

        try {
            // Get stats - wrap in try-catch as some types may not support MIN/MAX
            // For strings, we can get MIN/MAX but it might be expensive on huge tables. 
            // Limiting to a sample could be wise but requested simply.
            const statsResult = await run(`
                SELECT 
                    COUNT(DISTINCT "${colName}") as distinct_count,
                    MIN("${colName}")::VARCHAR as min_val,
                    MAX("${colName}")::VARCHAR as max_val
                FROM ${tableName}
            `);

            const s = statsResult.rows[0];
            stats.push({
                column_name: colName,
                data_type: colType,
                distinct_count: Number(s.distinct_count) || 0,
                min_value: s.min_val,
                max_value: s.max_val
            });
        } catch (e) {
            // Fallback for unsupported types
            stats.push({
                column_name: colName,
                data_type: colType,
                distinct_count: 0,
                min_value: null,
                max_value: null
            });
        }
    }

    return stats;
}
