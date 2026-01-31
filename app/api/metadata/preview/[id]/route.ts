import { NextRequest, NextResponse } from 'next/server';
import { getDatasetById } from '@/services/metadataService';
import { run } from '@/services/duckdbService';

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const id = (await params).id;
        if (!id) {
            return NextResponse.json({ error: 'Dataset ID required' }, { status: 400 });
        }

        const dataset = await getDatasetById(id);
        if (!dataset) {
            return NextResponse.json({ error: 'Dataset not found' }, { status: 404 });
        }

        // Fetch first 100 rows
        const query = `SELECT * FROM ${dataset.table_name} LIMIT 100`;
        const result = await run(query);

        return NextResponse.json(result.rows, { status: 200 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
