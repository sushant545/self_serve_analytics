import { run } from './duckdbService';
import { validateSql } from './sqlValidator';

export async function executeSql(sql: string) {
    validateSql(sql);
    try {
        const timeoutMs = 30000;
        const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Query execution timed out')), timeoutMs)
        );

        return await Promise.race([
            run(sql),
            timeoutPromise
        ]) as any; // Cast because Promise.race returns union type and run returns specific type
    } catch (e: any) {
        throw new Error(`Execution Error: ${e.message}`);
    }
}
