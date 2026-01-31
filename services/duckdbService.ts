import duckdb from 'duckdb';
import path from 'path';

const DB_PATH = path.join(process.cwd(), 'data', 'app.duckdb');

// Use globalThis to persist the DB across Next.js hot-reloads in dev mode
// This prevents file locking issues on Windows
const globalForDuckDB = globalThis as unknown as {
  duckdb: duckdb.Database | undefined;
};

export interface QueryResult {
  columns: string[];
  rows: Record<string, any>[];
}

/**
 * Get or create the singleton Database instance.
 * Uses globalThis to survive hot-reloads.
 */
export const getDb = (): duckdb.Database => {
  if (!globalForDuckDB.duckdb) {
    console.log('[DuckDB] Creating new database connection...');
    globalForDuckDB.duckdb = new duckdb.Database(DB_PATH);
  }
  return globalForDuckDB.duckdb;
};

/**
 * Run a SQL query against DuckDB.
 * Uses the singleton database instance.
 */
export const run = async (sql: string): Promise<QueryResult> => {
  const db = getDb();
  return new Promise((resolve, reject) => {
    db.all(sql, (err, rows) => {
      if (err) {
        return reject(err);
      }

      const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
      resolve({ rows, columns });
    });
  });
};
