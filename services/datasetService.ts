import fs from 'fs/promises';
import path from 'path';

const DATASETS_FILE = path.join(process.cwd(), 'data', 'datasets.json');

export interface DatasetEntry {
    id: string;
    table_name: string;
    source_type: 'csv' | 'postgres';
    file_path: string;
    row_count: number;
    created_at: string;
}

export async function loadDatasets(): Promise<DatasetEntry[]> {
    try {
        const content = await fs.readFile(DATASETS_FILE, 'utf-8');
        return JSON.parse(content);
    } catch (e) {
        console.warn("Failed to load datasets.json, returning empty list", e);
        return [];
    }
}

export async function addDataset(entry: DatasetEntry): Promise<void> {
    const datasets = await loadDatasets();
    datasets.push(entry);
    await fs.writeFile(DATASETS_FILE, JSON.stringify(datasets, null, 2));
}

export async function removeDataset(id: string): Promise<void> {
    const datasets = await loadDatasets();
    const filtered = datasets.filter(d => d.id !== id);
    await fs.writeFile(DATASETS_FILE, JSON.stringify(filtered, null, 2));
}
