import { NextRequest, NextResponse } from 'next/server';
import { overrideSemanticDescription } from '@/services/metadataService';

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const id = (await params).id;
        const body = await request.json();
        const { column_name, user_description } = body;

        if (!id || !column_name || !user_description) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        await overrideSemanticDescription(id, column_name, user_description);

        return NextResponse.json({ success: true }, { status: 200 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
