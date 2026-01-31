import { run } from './duckdbService';
import { getDatasets, initMetadataTables } from './metadataService';
import fs from 'fs/promises';
import path from 'path';

// Polyfill for BigInt serialization
(BigInt.prototype as any).toJSON = function () {
    const val = Number(this);
    return Number.isSafeInteger(val) ? val : this.toString();
};

export interface ColumnSchema {
    name: string;
    type: string;
    distinct_count: number;
    sample_values: any[];
}

export interface TableSchema {
    name: string;
    columns: ColumnSchema[];
}

export interface DatabaseSchema {
    tables: TableSchema[];
}

const SCHEMA_PATH = path.join(process.cwd(), 'data', 'schema.json');

export async function extractSchema(): Promise<DatabaseSchema> {
    await initMetadataTables();
    const datasets = await getDatasets();
    const tables: TableSchema[] = [];

    for (const dataset of datasets) {
        const tableName = dataset.table_name;

        // 1. Describe
        // Note: DuckDB DESCRIBE returns column_name, column_type, etc.
        let describeRows: any[] = [];
        try {
            const res = await run(`DESCRIBE ${tableName}`);
            describeRows = res.rows;
        } catch (e) {
            console.warn(`Failed to describe table ${tableName}`, e);
            continue;
        }

        const columns: ColumnSchema[] = [];

        for (const col of describeRows) {
            const colName = col.column_name;
            const colType = col.column_type;

            // 2. Distinct Count
            let distinctCount = 0;
            try {
                const countRes = await run(`SELECT COUNT(DISTINCT "${colName}") as c FROM ${tableName}`);
                distinctCount = Number(countRes.rows[0].c);
            } catch (e) {
                // ignore
            }

            // 3. Sample Values (top 5 by frequency)
            let sampleValues: any[] = [];
            try {
                const sampleRes = await run(`SELECT "${colName}", COUNT(*) as freq FROM ${tableName} GROUP BY "${colName}" ORDER BY freq DESC LIMIT 5`);
                sampleValues = sampleRes.rows.map(r => r[colName]);
            } catch (e) {
                // ignore
            }

            columns.push({
                name: colName,
                type: colType,
                distinct_count: distinctCount,
                sample_values: sampleValues
            });
        }

        tables.push({
            name: tableName,
            columns
        });
    }

    const schema: DatabaseSchema = { tables };

    // Save to file
    await fs.writeFile(SCHEMA_PATH, JSON.stringify(schema, null, 2));

    return schema;
}

let cachedSchema: DatabaseSchema | null = null;

export async function getSchema(): Promise<DatabaseSchema> {
    if (cachedSchema) return cachedSchema;

    try {
        const content = await fs.readFile(SCHEMA_PATH, 'utf-8');
        cachedSchema = JSON.parse(content);
        return cachedSchema!;
    } catch (e) {
        cachedSchema = await extractSchema();
        return cachedSchema;
    }
}
