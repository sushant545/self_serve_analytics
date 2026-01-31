export class ValidationError extends Error { }

export function validateSql(sql: string) {
    const normalized = sql.trim().toUpperCase();

    if (!normalized.startsWith('SELECT')) {
        throw new ValidationError("Only SELECT queries are allowed.");
    }

    const forbidden = ['INSERT', 'UPDATE', 'DELETE', 'DROP', 'ALTER', 'CREATE', 'TRUNCATE', 'GRANT', 'REVOKE', 'ATTACH', 'DETACH'];

    for (const word of forbidden) {
        // Check for word boundary to avoid false positives (e.g. "update_date" column)
        const regex = new RegExp(`\\b${word}\\b`, 'i');
        if (regex.test(sql)) {
            throw new ValidationError(`Forbidden keyword: ${word}`);
        }
    }

    // Additional check for multiple statements (semicolon) logic?
    // DuckDB might allow multiple statements if separated. 
    // MVP: The compiler only generates one statement.
    // If user generated SQL (via self-healing?) it might try tricks.
    // But self-healing LLM is instructed to fix SQL string.
}
