'use client';

import { useState, useRef, useEffect } from 'react';
import styles from './ChatPanel.module.css';
import { ChartRenderer } from './ChartRenderer';
import { ResultsTable } from './ResultsTable';
import { SqlViewer } from './SqlViewer';

// ============================================================
// TYPES
// ============================================================

interface Message {
    role: 'user' | 'assistant';
    content?: string;
    data?: {
        result?: { rows: any[]; columns: string[] };
        sql?: string;
        viz?: { type: string; config: any; title?: string; description?: string };
        plan?: { question_type: string };
        meta?: { execution_time_ms?: number; self_healed?: boolean };
    };
    error?: string;
}

// ============================================================
// INLINE RESULT COMPONENT
// ============================================================

const InlineResult: React.FC<{ data: Message['data'] }> = ({ data }) => {
    const [showSql, setShowSql] = useState(false);
    const [activeView, setActiveView] = useState<'chart' | 'table'>('chart');

    if (!data) return null;

    const { result, sql, viz, plan, meta } = data;
    const rows = result?.rows || [];
    const hasData = rows.length > 0;

    // Determine chart type
    const chartType = viz?.type || 'table';
    const isChartable = ['bar', 'line', 'kpi', 'pie', 'area'].includes(chartType);

    return (
        <div className={styles.resultCard}>
            {/* Header with meta info */}
            {meta && (
                <div className={styles.resultMeta}>
                    <span className={styles.questionBadge}>{plan?.question_type || 'query'}</span>
                    {meta.execution_time_ms && (
                        <span className={styles.timing}>{meta.execution_time_ms}ms</span>
                    )}
                    {meta.self_healed && (
                        <span className={styles.healedBadge}>Auto-fixed</span>
                    )}
                </div>
            )}

            {/* Title & Description */}
            {viz?.title && <h3 className={styles.resultTitle}>{viz.title}</h3>}
            {viz?.description && <p className={styles.resultDesc}>{viz.description}</p>}

            {/* View Toggle (Chart/Table) */}
            {hasData && isChartable && chartType !== 'kpi' && (
                <div className={styles.viewToggle}>
                    <button
                        className={`${styles.toggleBtn} ${activeView === 'chart' ? styles.active : ''}`}
                        onClick={() => setActiveView('chart')}
                    >
                        📊 Chart
                    </button>
                    <button
                        className={`${styles.toggleBtn} ${activeView === 'table' ? styles.active : ''}`}
                        onClick={() => setActiveView('table')}
                    >
                        📋 Table
                    </button>
                </div>
            )}

            {/* Chart View */}
            {hasData && activeView === 'chart' && isChartable && chartType !== 'kpi' && (
                <div className={styles.chartContainer}>
                    <ChartRenderer
                        type={chartType as 'bar' | 'line' | 'pie'}
                        data={rows}
                        config={viz?.config}
                    />
                </div>
            )}

            {/* KPI View */}
            {hasData && chartType === 'kpi' && rows.length === 1 && (
                <div className={styles.kpiCard}>
                    <div className={styles.kpiValue}>
                        {formatValue(Object.values(rows[0])[0])}
                    </div>
                    <div className={styles.kpiLabel}>
                        {Object.keys(rows[0])[0]}
                    </div>
                </div>
            )}

            {/* Table View */}
            {hasData && (activeView === 'table' || !isChartable) && chartType !== 'kpi' && (
                <div className={styles.tableContainer}>
                    <ResultsTable data={rows} />
                </div>
            )}

            {/* No Data */}
            {!hasData && (
                <div className={styles.noData}>No data returned</div>
            )}

            {/* SQL Toggle */}
            {sql && (
                <div className={styles.sqlSection}>
                    <button
                        className={styles.sqlToggle}
                        onClick={() => setShowSql(!showSql)}
                    >
                        {showSql ? '▼ Hide SQL' : '▶ View Generated SQL'}
                    </button>
                    {showSql && <SqlViewer sql={sql} />}
                </div>
            )}
        </div>
    );
};

function formatValue(val: any): string {
    if (val === null || val === undefined) return 'N/A';
    if (typeof val === 'number') {
        if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
        if (val >= 1000) return `${(val / 1000).toFixed(1)}K`;
        return val.toLocaleString();
    }
    return String(val);
}

// ============================================================
// CHAT PANEL (Main Component)
// ============================================================

export const ChatPanel: React.FC = () => {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    const isHero = messages.length === 0;

    useEffect(() => {
        if (messages.length > 0 && scrollRef.current) {
            scrollRef.current.scrollTo({
                top: scrollRef.current.scrollHeight,
                behavior: 'smooth'
            });
        }
    }, [messages]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || loading) return;

        const question = input;
        setInput('');
        setMessages(prev => [...prev, { role: 'user', content: question }]);
        setLoading(true);

        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ question })
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || 'Failed to fetch');
            }

            // Add assistant message with full result data
            setMessages(prev => [...prev, {
                role: 'assistant',
                data: {
                    result: data.result,
                    sql: data.sql,
                    viz: data.viz,
                    plan: data.plan,
                    meta: data.meta
                }
            }]);
        } catch (err: any) {
            setMessages(prev => [...prev, {
                role: 'assistant',
                error: err.message
            }]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={styles.container}>
            {/* Messages Area */}
            <div className={styles.messages} ref={scrollRef}>
                {/* Hero Section (Only valid when no messages) */}
                {isHero && (
                    <div className={styles.hero}>
                        <div className={styles.heroIcon}>⚡</div>
                        <h1 className={styles.heroTitle}>How can I help you?</h1>
                        <p className={styles.heroSubtitle}>
                            Ask me to analyze your data, find trends, or visualize key metrics.
                            Analyze datasets or compare metrics instantly.
                        </p>
                    </div>
                )}

                {messages.map((msg, i) => (
                    <div
                        key={i}
                        className={`${styles.message} ${msg.role === 'user' ? styles.userMessage : styles.assistantMessage}`}
                    >
                        {msg.role === 'user' ? (
                            <div className={styles.userBubble}>{msg.content}</div>
                        ) : (
                            <div className={styles.assistantContent}>
                                {msg.content && <div className={styles.text}>{msg.content}</div>}
                                {msg.error && <div className={styles.error}>❌ {msg.error}</div>}
                                {msg.data && <InlineResult data={msg.data} />}
                            </div>
                        )}
                    </div>
                ))}

                {loading && (
                    <div className={styles.loadingContainer}>
                        <div className={styles.loading}>
                            <div className={styles.dot}></div>
                            <div className={styles.dot}></div>
                            <div className={styles.dot}></div>
                        </div>
                        <span className={styles.loadingText}>Analyzing your data...</span>
                    </div>
                )}
            </div>

            {/* Input Form Wrapper */}
            <div className={styles.inputFormWrapper}>
                <form
                    onSubmit={handleSubmit}
                    className={`${styles.inputForm} ${isHero ? styles.center : ''}`}
                >
                    <input
                        type="text"
                        className={styles.input}
                        placeholder={isHero ? "What would you like to know?" : "Ask a follow-up question..."}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        disabled={loading}
                        autoFocus
                    />
                    <button type="submit" className={styles.sendBtn} disabled={loading || !input.trim()}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 20, height: 20 }}>
                            <line x1="12" y1="19" x2="12" y2="5"></line>
                            <polyline points="5 12 12 5 19 12"></polyline>
                        </svg>
                    </button>
                </form>
            </div>
        </div>
    );
};
