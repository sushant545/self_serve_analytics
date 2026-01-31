import { NextRequest, NextResponse } from 'next/server';
import { getDatasetById, getColumns, getSemanticColumns } from '@/services/metadataService';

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

        const columns = await getColumns(id);
        const semantic_columns = await getSemanticColumns(id);

        return NextResponse.json({
            dataset,
            columns,
            semantic_columns
        }, { status: 200 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
