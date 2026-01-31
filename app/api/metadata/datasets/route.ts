import { NextResponse } from 'next/server';
import { getDatasets, initMetadataTables } from '@/services/metadataService';

export async function GET() {
    try {
        // Ensure tables exist
        await initMetadataTables();

        const datasets = await getDatasets();
        return NextResponse.json(datasets, { status: 200 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
