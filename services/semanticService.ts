import yaml from 'js-yaml';
import fs from 'fs/promises';
import path from 'path';

export interface SemanticModel {
    entities: Record<string, { table: string }>;
    measures: Record<string, { sql: string; entity?: string }>;
    dimensions: Record<string, { column?: string; sql?: string; entity?: string }>;
    synonyms: Record<string, string>;
}

const SEMANTIC_PATH = path.join(process.cwd(), 'data', 'semantic.yaml');

let loadedModel: SemanticModel | null = null;

export async function loadSemantic(): Promise<SemanticModel> {
    if (loadedModel) return loadedModel;

    try {
        const content = await fs.readFile(SEMANTIC_PATH, 'utf-8');
        loadedModel = yaml.load(content) as SemanticModel;
        return loadedModel;
    } catch (e) {
        console.error("Failed to load semantic model:", e);
        // Return empty model or throw
        throw e;
    }
}

export async function resolveMetric(name: string): Promise<{ name: string, sql: string, entity?: string } | null> {
    const model = await loadSemantic();
    const canonical = model.synonyms[name.toLowerCase()] || name.toLowerCase();

    if (model.measures[canonical]) {
        const m = model.measures[canonical];
        return { name: canonical, sql: m.sql, entity: m.entity };
    }
    return null;
}

export async function resolveDimension(name: string): Promise<{ name: string, sql: string, entity?: string } | null> {
    const model = await loadSemantic();
    const canonical = model.synonyms[name.toLowerCase()] || name.toLowerCase();

    if (model.dimensions[canonical]) {
        const dim = model.dimensions[canonical];
        const sql = dim.sql || dim.column || canonical;
        return { name: canonical, sql, entity: dim.entity };
    }
    return null;
}

export async function resolveSynonym(word: string): Promise<string> {
    const model = await loadSemantic();
    return model.synonyms[word.toLowerCase()] || word.toLowerCase();
}
