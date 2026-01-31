import { NextRequest, NextResponse } from 'next/server';
import { run } from '@/services/duckdbService';
import { addConnection } from '@/services/connectionService';
import {
    initMetadataTables,
    registerDataset,
    registerColumn,
    autoSeedSemantics,
    ColumnMeta
} from '@/services/metadataService';
import crypto from 'crypto';

// Polyfill for BigInt serialization
(BigInt.prototype as any).toJSON = function () {
    const val = Number(this);
    return Number.isSafeInteger(val) ? val : this.toString();
};

export async function POST(req: NextRequest) {
    try {
        // Ensure metadata tables exist
        await initMetadataTables();

        const body = await req.json();
        const { host, port, database, user, password } = body;

        // Basic validation
        if (!host || !port || !database || !user || !password) {
            return NextResponse.json({ error: 'Missing credentials' }, { status: 400 });
        }

        // Install/Load postgres extension
        await run("INSTALL postgres; LOAD postgres;");

        const connectionString = `host=${host} port=${port} dbname=${database} user=${user} password=${password}`;

        // Clean up previous if exists
        try { await run("DETACH pg"); } catch { /* ignore */ }

        const sql = `ATTACH '${connectionString}' AS pg (TYPE POSTGRES, READ_ONLY)`;

        // This will throw if connection fails
        await run(sql);

        // Enumerate tables from the attached PostgreSQL database
        const tablesResult = await run(`
            SELECT table_name 
            FROM pg.information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_type = 'BASE TABLE'
        `);

        const tables = tablesResult.rows.map(r => r.table_name as string);

        // Save connection to legacy registry (for sidebar display)
        await addConnection({
            id: crypto.randomUUID(),
            name: database,
            alias: 'pg',
            tables,
            created_at: new Date().toISOString()
        });

        // Register each table in metadata
        for (const tableName of tables) {
            const fullTableName = `pg.public.${tableName}`;

            try {
                // Get row count
                const countResult = await run(`SELECT COUNT(*) as count FROM ${fullTableName}`);
                const rowCount = Number(countResult.rows[0]?.count || 0);

                // Register dataset
                const datasetId = await registerDataset({
                    name: tableName,
                    source_type: 'postgres',
                    table_name: fullTableName,
                    row_count: rowCount
                });

                // Get column info
                const colsResult = await run(`
                    SELECT column_name, data_type 
                    FROM pg.information_schema.columns 
                    WHERE table_schema = 'public' AND table_name = '${tableName}'
                `);

                const columnMetas: ColumnMeta[] = [];
                for (const col of colsResult.rows) {
                    const colMeta: Omit<ColumnMeta, 'id'> = {
                        dataset_id: datasetId,
                        column_name: col.column_name as string,
                        data_type: col.data_type as string,
                        nullable: true,
                        distinct_count: 0, // Skip stats for PG tables (expensive)
                        min_value: null,
                        max_value: null,
                        sample_values: null
                    };
                    await registerColumn(colMeta);
                    columnMetas.push({ id: '', ...colMeta });
                }

                // Auto-seed semantics
                await autoSeedSemantics(datasetId, fullTableName, columnMetas);

            } catch (e) {
                console.warn(`Failed to register table ${tableName}:`, e);
                // Continue with other tables
            }
        }

        return NextResponse.json({
            success: true,
            database,
            tables
        });

    } catch (e: any) {
        console.error(e);
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

