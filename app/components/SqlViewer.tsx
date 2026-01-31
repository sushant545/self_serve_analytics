'use client';

import React from 'react';
import styles from './SqlViewer.module.css';

interface Props {
    sql: string;
}

// SQL Keywords to highlight
const KEYWORDS = [
    'SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'LIMIT', 'OFFSET',
    'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'ON', 'AS', 'AND', 'OR', 'NOT',
    'IN', 'BETWEEN', 'LIKE', 'IS', 'NULL', 'TRUE', 'FALSE', 'ASC', 'DESC',
    'DISTINCT', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'HAVING', 'UNION', 'ALL',
    'EXISTS', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'CAST', 'NULLS', 'FIRST', 'LAST',
    'WITH', 'OVER', 'PARTITION', 'BY', 'ROWS', 'RANGE', 'PRECEDING', 'FOLLOWING'
];

// DuckDB functions
const FUNCTIONS = [
    'DATE_TRUNC', 'DATE_PART', 'EXTRACT', 'STRFTIME', 'NOW', 'CURRENT_DATE',
    'CURRENT_TIMESTAMP', 'COALESCE', 'NULLIF', 'GREATEST', 'LEAST',
    'ROUND', 'FLOOR', 'CEIL', 'ABS', 'POWER', 'SQRT', 'LOG', 'LN',
    'UPPER', 'LOWER', 'TRIM', 'LTRIM', 'RTRIM', 'LENGTH', 'SUBSTRING',
    'CONCAT', 'REPLACE', 'SPLIT_PART', 'REGEXP_MATCHES', 'LAG', 'LEAD',
    'ROW_NUMBER', 'RANK', 'DENSE_RANK', 'FIRST_VALUE', 'LAST_VALUE'
];

export const SqlViewer: React.FC<Props> = ({ sql }) => {
    const highlightSql = (code: string): React.ReactNode[] => {
        const lines = code.split('\n');

        return lines.map((line, lineIndex) => {
            const tokens: React.ReactNode[] = [];
            let remaining = line;
            let position = 0;

            while (remaining.length > 0) {
                let matched = false;

                // Check for string literals
                const stringMatch = remaining.match(/^('[^']*')/);
                if (stringMatch) {
                    tokens.push(
                        <span key={position} className={styles.string}>{stringMatch[1]}</span>
                    );
                    remaining = remaining.slice(stringMatch[1].length);
                    position += stringMatch[1].length;
                    matched = true;
                    continue;
                }

                // Check for numbers
                const numberMatch = remaining.match(/^(\d+\.?\d*)/);
                if (numberMatch) {
                    tokens.push(
                        <span key={position} className={styles.number}>{numberMatch[1]}</span>
                    );
                    remaining = remaining.slice(numberMatch[1].length);
                    position += numberMatch[1].length;
                    matched = true;
                    continue;
                }

                // Check for functions (before keywords)
                for (const func of FUNCTIONS) {
                    const regex = new RegExp(`^(${func})\\s*\\(`, 'i');
                    const funcMatch = remaining.match(regex);
                    if (funcMatch) {
                        tokens.push(
                            <span key={position} className={styles.function}>{funcMatch[1]}</span>
                        );
                        remaining = remaining.slice(funcMatch[1].length);
                        position += funcMatch[1].length;
                        matched = true;
                        break;
                    }
                }
                if (matched) continue;

                // Check for keywords
                for (const keyword of KEYWORDS) {
                    const regex = new RegExp(`^(${keyword})(?=\\s|$|,|\\(|\\))`, 'i');
                    const keywordMatch = remaining.match(regex);
                    if (keywordMatch) {
                        tokens.push(
                            <span key={position} className={styles.keyword}>{keywordMatch[1]}</span>
                        );
                        remaining = remaining.slice(keywordMatch[1].length);
                        position += keywordMatch[1].length;
                        matched = true;
                        break;
                    }
                }
                if (matched) continue;

                // Check for operators
                const opMatch = remaining.match(/^([=<>!]+|[+\-*/%])/);
                if (opMatch) {
                    tokens.push(
                        <span key={position} className={styles.operator}>{opMatch[1]}</span>
                    );
                    remaining = remaining.slice(opMatch[1].length);
                    position += opMatch[1].length;
                    continue;
                }

                // Check for punctuation
                const punctMatch = remaining.match(/^([(),.])/);
                if (punctMatch) {
                    tokens.push(
                        <span key={position} className={styles.punctuation}>{punctMatch[1]}</span>
                    );
                    remaining = remaining.slice(1);
                    position += 1;
                    continue;
                }

                // Check for identifiers/columns
                const identMatch = remaining.match(/^([a-zA-Z_][a-zA-Z0-9_]*)/);
                if (identMatch) {
                    tokens.push(
                        <span key={position} className={styles.identifier}>{identMatch[1]}</span>
                    );
                    remaining = remaining.slice(identMatch[1].length);
                    position += identMatch[1].length;
                    continue;
                }

                // Whitespace or any other character
                tokens.push(remaining[0]);
                remaining = remaining.slice(1);
                position += 1;
            }

            return (
                <div key={lineIndex} className={styles.line}>
                    <span className={styles.lineNumber}>{lineIndex + 1}</span>
                    <span className={styles.lineContent}>{tokens}</span>
                </div>
            );
        });
    };

    const copyToClipboard = () => {
        navigator.clipboard.writeText(sql);
    };

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <div className={styles.headerLeft}>
                    <span className={styles.fileIcon}>📄</span>
                    <span className={styles.fileName}>query.sql</span>
                </div>
                <button className={styles.copyBtn} onClick={copyToClipboard} title="Copy SQL">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                </button>
            </div>
            <div className={styles.codeArea}>
                <pre className={styles.code}>
                    {highlightSql(sql)}
                </pre>
            </div>
        </div>
    );
};
