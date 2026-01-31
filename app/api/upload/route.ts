import { NextRequest, NextResponse } from 'next/server';
import { run } from '@/services/duckdbService';
import { triggerSemanticProfiling } from '@/services/semanticProfileService';
import {
    initMetadataTables,
    registerDataset,
    registerColumn,
    autoSeedSemantics,
    extractColumnStats,
    ColumnMeta
} from '@/services/metadataService';
import path from 'path';
import fs from 'fs/promises';

// Polyfill for BigInt serialization
(BigInt.prototype as any).toJSON = function () {
    const val = Number(this);
    return Number.isSafeInteger(val) ? val : this.toString();
};

export async function POST(req: NextRequest) {
    let filePath = '';

    try {
        // Ensure metadata tables exist
        await initMetadataTables();

        const formData = await req.formData();
        const file = formData.get('file') as File;

        if (!file) {
            return NextResponse.json({ error: 'No file provided' }, { status: 400 });
        }

        const buffer = Buffer.from(await file.arrayBuffer());

        // Derive table name
        const nameWithoutExt = path.parse(file.name).name;
        const sanitizedName = nameWithoutExt.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
        const tableName = `t_${sanitizedName}`;

        const uploadDir = path.join(process.cwd(), 'data', 'uploads');

        try {
            await fs.mkdir(uploadDir, { recursive: true });
        } catch {
            // ignore if exists
        }

        filePath = path.join(uploadDir, file.name);
        await fs.writeFile(filePath, buffer);

        // DuckDB needs forward slashes on Windows for paths in SQL
        const duckDbPath = filePath.replace(/\\/g, '/');

        // Check if file exists
        await fs.access(filePath);

        // Register in DuckDB
        const sql = `CREATE OR REPLACE TABLE ${tableName} AS SELECT * FROM read_csv_auto('${duckDbPath}')`;
        await run(sql);

        // Get row count
        const countResult = await run(`SELECT COUNT(*) as count FROM ${tableName}`);
        const countVal = countResult.rows[0].count;
        const rowCount = typeof countVal === 'bigint' ? Number(countVal) : Number(countVal);

        // Register dataset in metadata
        const datasetId = await registerDataset({
            name: nameWithoutExt,
            source_type: 'csv',
            table_name: tableName,
            row_count: rowCount
        });

        // Extract and register column metadata
        const columnStats = await extractColumnStats(tableName);
        const columnMetas: ColumnMeta[] = [];

        for (const col of columnStats) {
            const colMeta: Omit<ColumnMeta, 'id'> = {
                dataset_id: datasetId,
                column_name: col.column_name,
                data_type: col.data_type,
                nullable: true,
                distinct_count: col.distinct_count,
                min_value: col.min_value,
                max_value: col.max_value,
                sample_values: null
            };

            await registerColumn(colMeta);
            columnMetas.push({ id: '', ...colMeta });
        }


        // Auto-seed semantic layer (Legacy/Chat System)
        await autoSeedSemantics(datasetId, tableName, columnMetas);

        // Trigger AI Semantic Profiling (New Metadata Explorer)
        triggerSemanticProfiling(datasetId, tableName);

        return NextResponse.json({
            id: datasetId,
            table_name: tableName,
            row_count: rowCount,
            columns: columnStats.map(c => c.column_name)
        }, { status: 200 });

    } catch (e: any) {
        console.error("Upload failed:");
        console.error("Error name:", e?.name);
        console.error("Error message:", e?.message);
        console.error("Error stack:", e?.stack);

        // Cleanup file if it was written
        if (filePath) {
            try {
                await fs.unlink(filePath);
            } catch {
                // ignore cleanup errors
            }
        }

        // Return a proper error response
        const errorMessage = e?.message || String(e);
        return NextResponse.json({
            error: errorMessage,
            details: "Check server console for full error"
        }, { status: 500 });
    }
}

