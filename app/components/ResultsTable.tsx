'use client';

import React from 'react';
import styles from './ResultsTable.module.css';

interface Props {
    data: any[];
}

// Format values safely for display
function formatValue(value: any): string {
    if (value === null || value === undefined) {
        return '';
    }
    if (typeof value === 'bigint') {
        return value.toString();
    }
    if (typeof value === 'object') {
        // Handle Date objects
        if (value instanceof Date) {
            return value.toLocaleDateString();
        }
        // Handle Sets, Maps, or other objects
        try {
            return JSON.stringify(value);
        } catch {
            return '[Object]';
        }
    }
    return String(value);
}

export const ResultsTable: React.FC<Props> = ({ data }) => {
    if (!data || data.length === 0) return <div className={styles.empty}>No data</div>;

    const columns = Object.keys(data[0]);

    return (
        <div className={styles.container}>
            <table className={styles.table}>
                <thead>
                    <tr>
                        {columns.map(col => <th key={col}>{col}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {data.map((row, i) => (
                        <tr key={i}>
                            {columns.map(col => <td key={col}>{formatValue(row[col])}</td>)}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

