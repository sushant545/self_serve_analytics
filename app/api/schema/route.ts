import { NextResponse } from 'next/server';
import { extractSchema } from '@/services/schemaService';

export async function GET() {
    try {
        const schema = await extractSchema();
        return NextResponse.json(schema);
    } catch (e: any) {
        console.error(e);
        return NextResponse.json({ error: e.message || String(e) }, { status: 500 });
    }
}
