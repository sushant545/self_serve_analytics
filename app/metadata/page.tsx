'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import styles from './metadata.module.css';

interface DatasetListItem {
    id: string;
    name: string;
    source_type: string;
    table_name: string;
    row_count: number;
    created_at: string;
}

interface DatasetDetails {
    dataset: DatasetListItem;
    columns: any[];
    semantic_columns: any[];
}

export default function MetadataPage() {
    const [datasets, setDatasets] = useState<DatasetListItem[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [details, setDetails] = useState<DatasetDetails | null>(null);
    const [preview, setPreview] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [loadingDetails, setLoadingDetails] = useState(false);

    // Fetch datasets on mount
    useEffect(() => {
        fetchDatasets();
    }, []);

    const fetchDatasets = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/metadata/datasets');
            const data = await res.json();
            if (Array.isArray(data)) {
                setDatasets(data);
                // Select first by default if available
                if (data.length > 0) handleSelect(data[0].id);
            }
        } catch (e) {
            console.error('Failed to fetch datasets', e);
        } finally {
            setLoading(false);
        }
    };

    const handleSelect = async (id: string, forceRefresh = false) => {
        if (!forceRefresh) {
            setSelectedId(id);
            setLoadingDetails(true);
            setDetails(null);
            setPreview([]);
        }

        try {
            // Fetch Details
            const resDetails = await fetch(`/api/metadata/dataset/${id}`);
            const dataDetails = await resDetails.json();
            setDetails(dataDetails);

            // Fetch Preview (only if not refreshing just metadata)
            if (!forceRefresh) {
                const resPreview = await fetch(`/api/metadata/preview/${id}`);
                const dataPreview = await resPreview.json();
                if (Array.isArray(dataPreview)) {
                    setPreview(dataPreview);
                }
            }
        } catch (e) {
            console.error('Failed to fetch details', e);
        } finally {
            if (!forceRefresh) setLoadingDetails(false);
        }
    };

    const handleSaveDescription = async (datasetId: string, columnName: string, newDescription: string) => {
        try {
            const res = await fetch(`/api/metadata/dataset/${datasetId}/override`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    column_name: columnName,
                    user_description: newDescription
                })
            });

            if (res.ok) {
                // Refresh details to show new description
                await handleSelect(datasetId, true);
            } else {
                alert("Failed to save description");
            }
        } catch (e) {
            console.error("Save failed", e);
            alert("Error saving description");
        }
    };

    return (
        <div className={styles.container}>
            {/* App Header */}
            <header className={styles.header}>
                <Link href="/" className={styles.title} style={{ textDecoration: 'none' }}>
                    ← Analyzx Metadata
                </Link>
            </header>

            <div className={styles.main}>
                {/* LEFT PANEL: Dataset List */}
                <div className={styles.sidebar}>
                    <div className={styles.sidebarHeader}>Available Datasets</div>
                    <div className={styles.list}>
                        {loading && <div style={{ padding: '1rem', color: '#888' }}>Loading...</div>}
                        {datasets.map(d => (
                            <div
                                key={d.id}
                                className={`${styles.listItem} ${selectedId === d.id ? styles.selectedItem : ''}`}
                                onClick={() => handleSelect(d.id)}
                            >
                                <div className={styles.itemName}>
                                    <span style={{ fontSize: '1.2rem' }}>{d.source_type === 'csv' ? '📄' : '🗄️'}</span>
                                    {d.name}
                                </div>
                                <div className={styles.itemMeta}>
                                    <span>{d.row_count?.toLocaleString()} rows</span>
                                    <span>{d.source_type.toUpperCase()}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* RIGHT PANEL: Details */}
                <div className={styles.content}>
                    {loadingDetails && (
                        <div className={styles.emptyState}>Loading dataset details...</div>
                    )}

                    {!loadingDetails && !details && (
                        <div className={styles.emptyState}>Select a dataset to view metadata</div>
                    )}

                    {!loadingDetails && details && (
                        <div className={styles.contentScroll}>
                            {/* Section 1: Header */}
                            <div className={styles.detailHeader}>
                                <div className={styles.detailTitle}>{details.dataset.name}</div>
                                <div className={styles.detailMeta}>
                                    <div className={styles.metaItem}>
                                        <span>SOURCE:</span>
                                        <b>{details.dataset.source_type.toUpperCase()}</b>
                                    </div>
                                    <div className={styles.metaItem}>
                                        <span>TABLE:</span>
                                        <code style={{ background: '#333', padding: '2px 6px', borderRadius: 4 }}>
                                            {details.dataset.table_name}
                                        </code>
                                    </div>
                                    <div className={styles.metaItem}>
                                        <span>CREATED:</span>
                                        {new Date(details.dataset.created_at).toLocaleDateString()}
                                    </div>
                                </div>
                            </div>

                            {/* Section 4: Semantic Summary (Placed fast for visibility) */}
                            <div className={styles.section} style={{ animationDelay: '0.1s' }}>
                                <div className={styles.sectionHeader}>
                                    <span>🤖 Semantic AI Profile</span>
                                </div>
                                <div className={styles.summaryBox}>
                                    <p>
                                        This dataset appears to contain <b>{details.dataset.row_count.toLocaleString()}</b> records.
                                        Our AI has analyzed the schema and sample values.
                                    </p>
                                    <div style={{ marginTop: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                                        {/* Simple visualization of semantic tags */}
                                        {details.semantic_columns?.slice(0, 5).map((sem: any) => (
                                            <span key={sem.id} className={`${styles.badge} ${styles[sem.semantic_type]}`}>
                                                {sem.column_name} ({sem.semantic_type})
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Section 2: Table Preview */}
                            <div className={styles.section} style={{ animationDelay: '0.2s' }}>
                                <div className={styles.sectionHeader}>
                                    <span>Data Preview (100 rows)</span>
                                </div>
                                <div className={styles.tableContainer}>
                                    <div className={styles.tableWrapper}>
                                        <table className={styles.table}>
                                            <thead>
                                                <tr>
                                                    {preview.length > 0 && Object.keys(preview[0]).map(k => (
                                                        <th key={k}>{k}</th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {preview.map((row, i) => (
                                                    <tr key={i}>
                                                        {Object.values(row).map((v: any, j) => (
                                                            <td key={j}>{String(v)}</td>
                                                        ))}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>

                            {/* Section 3: Column Metadata */}
                            <div className={styles.section} style={{ animationDelay: '0.3s' }}>
                                <div className={styles.sectionHeader}>
                                    <span>Column Metadata & Statistics</span>
                                </div>
                                <div className={styles.metadataGrid}>
                                    {details.columns.map((col: any) => {
                                        // Find semantic info
                                        const sem = details.semantic_columns?.find((s: any) => s.column_name === col.column_name);
                                        return (
                                            <div key={col.id} className={styles.columnCard}>
                                                <div className={styles.colInfo}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
                                                        <div className={styles.colName}>{col.column_name}</div>
                                                        <span className={styles.colType}>{col.data_type}</span>
                                                        {sem && (
                                                            <span className={`${styles.badge} ${styles[sem.semantic_type]}`}>
                                                                {sem.semantic_type}
                                                            </span>
                                                        )}
                                                    </div>

                                                    {/* Editable Meaning Section */}
                                                    <div style={{ marginTop: '0.5rem', fontSize: '0.9rem' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#aaa', fontSize: '0.8rem', marginBottom: '0.2rem' }}>
                                                            <span>MEANING / CONTEXT</span>
                                                            <button
                                                                onClick={() => {
                                                                    const currentDesc = sem?.final_description || sem?.description || '';
                                                                    const key = col.column_name;
                                                                    // Toggle edit mode logic would go here ideally, but for now we use prompts or simple inline switch
                                                                    const newDesc = prompt("Update meaning for " + col.column_name, currentDesc);
                                                                    if (newDesc !== null && newDesc !== currentDesc) {
                                                                        handleSaveDescription(details.dataset.id, col.column_name, newDesc);
                                                                    }
                                                                }}
                                                                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem', padding: '0 4px' }}
                                                                title="Edit Description"
                                                            >
                                                                ✏️
                                                            </button>
                                                            {sem?.user_description && <span style={{ fontSize: '0.7rem', color: '#4ade80' }}>(User Edits Applied)</span>}
                                                        </div>
                                                        <div style={{ color: '#e5e5e5', lineHeight: '1.4', fontStyle: sem?.final_description ? 'normal' : 'italic', opacity: sem?.final_description ? 1 : 0.6 }}>
                                                            {sem?.final_description || sem?.description || "No description available."}
                                                        </div>
                                                    </div>

                                                    <div className={styles.colStats} style={{ marginTop: '0.75rem' }}>
                                                        {col.distinct_count > 0 && (
                                                            <span className={styles.statItem}>
                                                                <span>Distinct:</span> {col.distinct_count}
                                                            </span>
                                                        )}
                                                        {col.min_value && (
                                                            <span className={styles.statItem}>
                                                                <span>Min:</span> {col.min_value}
                                                            </span>
                                                        )}
                                                        {col.max_value && (
                                                            <span className={styles.statItem}>
                                                                <span>Max:</span> {col.max_value}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                {sem?.confidence_score && (
                                                    <div style={{ textAlign: 'center', minWidth: 60, marginLeft: '1rem' }}>
                                                        <div style={{ fontSize: '0.7rem', color: '#888' }}>AI Score</div>
                                                        <div style={{ fontWeight: 'bold', color: sem.confidence_score > 0.8 ? '#4ade80' : '#facc15' }}>
                                                            {Math.round(sem.confidence_score * 100)}%
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
