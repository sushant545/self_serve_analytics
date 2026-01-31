import { NextResponse } from 'next/server';
import { loadConnections } from '@/services/connectionService';

export async function GET() {
    const connections = await loadConnections();
    return NextResponse.json(connections);
}
