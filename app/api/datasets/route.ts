import { NextRequest, NextResponse } from 'next/server';
import { getDatasets, removeDataset } from '@/services/metadataService';

export async function GET() {
    try {
        const datasets = await getDatasets();
        return NextResponse.json({ datasets }, { status: 200 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function DELETE(req: NextRequest) {
    try {
        const body = await req.json();
        const { id } = body;

        if (!id) {
            return NextResponse.json({ error: 'Dataset ID required' }, { status: 400 });
        }

        await removeDataset(id);
        return NextResponse.json({ success: true }, { status: 200 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
