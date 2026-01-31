import fs from 'fs/promises';
import path from 'path';

const CONNECTIONS_FILE = path.join(process.cwd(), 'data', 'connections.json');

export interface ConnectionEntry {
    id: string;
    name: string;       // Database name (e.g., "analyst_db")
    alias: string;      // DuckDB alias (e.g., "pg")
    tables: string[];   // List of table names
    created_at: string;
}

export async function loadConnections(): Promise<ConnectionEntry[]> {
    try {
        const content = await fs.readFile(CONNECTIONS_FILE, 'utf-8');
        return JSON.parse(content);
    } catch {
        // File doesn't exist yet
        return [];
    }
}

export async function addConnection(entry: ConnectionEntry): Promise<void> {
    const connections = await loadConnections();
    // Remove existing connection with same alias (replace)
    const filtered = connections.filter(c => c.alias !== entry.alias);
    filtered.push(entry);
    await fs.writeFile(CONNECTIONS_FILE, JSON.stringify(filtered, null, 2));
}

export async function removeConnection(alias: string): Promise<void> {
    const connections = await loadConnections();
    const filtered = connections.filter(c => c.alias !== alias);
    await fs.writeFile(CONNECTIONS_FILE, JSON.stringify(filtered, null, 2));
}
