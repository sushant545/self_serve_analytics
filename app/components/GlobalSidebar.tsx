'use client';

import React, { useState, useEffect } from 'react';
import styles from './GlobalSidebar.module.css';
import { FileUploader } from './FileUploader';
import { DbConnector } from './DbConnector';

interface Dataset {
    id: string;
    name: string;
    source_type: 'csv' | 'postgres';
    table_name: string;
    created_at: string;
}

export const GlobalSidebar = () => {
    const [activeTab, setActiveTab] = useState<'data' | 'connect'>('data');
    const [datasets, setDatasets] = useState<Dataset[]>([]);
    const [loading, setLoading] = useState(false);

    const fetchDatasets = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/datasets');
            const data = await res.json();
            if (data.datasets) {
                setDatasets(data.datasets);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this dataset? This cannot be undone.')) return;

        try {
            await fetch('/api/datasets', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            fetchDatasets(); // Refresh list
        } catch (err) {
            console.error(err);
        }
    };

    useEffect(() => {
        fetchDatasets();
        // Poll for updates every 10s or rely on manual refresh
        const interval = setInterval(fetchDatasets, 10000);
        return () => clearInterval(interval);
    }, []);

    const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({
        databases: false,
        csv: false,
        docs: true, // Collapsed by default
    });

    const toggleSection = (section: string) => {
        setCollapsedSections(prev => ({
            ...prev,
            [section]: !prev[section]
        }));
    };

    const dbs = datasets.filter(d => d.source_type === 'postgres');
    const csvs = datasets.filter(d => d.source_type === 'csv');

    return (
        <div className={`${styles.sidebar} glass-panel`}>
            {/* Header */}
            <div className={styles.header}>
                <div className={styles.logo}>
                    <div className={styles.logoIcon}>⚡</div>
                    <span className={styles.logoText}>Analyzx</span>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className={styles.tabs}>
                <button
                    className={`${styles.tab} ${activeTab === 'data' ? styles.activeTab : ''}`}
                    onClick={() => setActiveTab('data')}
                >
                    Data
                </button>
                <button
                    className={`${styles.tab} ${activeTab === 'connect' ? styles.activeTab : ''}`}
                    onClick={() => setActiveTab('connect')}
                >
                    Connect
                </button>
            </div>

            {/* Content Area */}
            <div className={styles.content}>
                {activeTab === 'connect' && (
                    <div className={styles.connectSection}>
                        <h3>Add Data Source</h3>
                        <div className={styles.connectItem}>
                            <FileUploader />
                        </div>
                        <div className={styles.connectItem}>
                            <DbConnector />
                        </div>
                    </div>
                )}

                {activeTab === 'data' && (
                    <div className={styles.dataList}>
                        {/* Databases Section */}
                        <div
                            className={styles.sectionHeader}
                            onClick={() => toggleSection('databases')}
                            style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                        >
                            <span>DATABASES</span>
                            <span className={styles.chevron} style={{ transform: collapsedSections.databases ? 'rotate(-90deg)' : 'rotate(0deg)' }}>
                                ▾
                            </span>
                        </div>
                        {!collapsedSections.databases && (
                            <div className={styles.list}>
                                {dbs.length === 0 && <div className={styles.empty}>No databases connected</div>}
                                {dbs.map(d => (
                                    <div key={d.id} className={styles.item}>
                                        <span className={styles.itemIcon}>🗄️</span>
                                        <span className={styles.itemName}>{d.name}</span>
                                        <button className={styles.deleteBtn} onClick={() => handleDelete(d.id)}>×</button>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* CSVs Section */}
                        <div
                            className={styles.sectionHeader}
                            onClick={() => toggleSection('csv')}
                            style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                        >
                            <span>CSV FILES</span>
                            <span className={styles.chevron} style={{ transform: collapsedSections.csv ? 'rotate(-90deg)' : 'rotate(0deg)' }}>
                                ▾
                            </span>
                        </div>
                        {!collapsedSections.csv && (
                            <div className={styles.list}>
                                {csvs.length === 0 && <div className={styles.empty}>No files uploaded</div>}
                                {csvs.map(d => (
                                    <div key={d.id} className={styles.item}>
                                        <span className={styles.itemIcon}>📄</span>
                                        <span className={styles.itemName}>{d.name}</span>
                                        <button className={styles.deleteBtn} onClick={() => handleDelete(d.id)}>×</button>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* PDF Section (Placeholder) */}
                        <div
                            className={styles.sectionHeader}
                            onClick={() => toggleSection('docs')}
                            style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                        >
                            <span>DOCUMENTS</span>
                            <span className={styles.chevron} style={{ transform: collapsedSections.docs ? 'rotate(-90deg)' : 'rotate(0deg)' }}>
                                ▾
                            </span>
                        </div>
                        {!collapsedSections.docs && (
                            <div className={styles.list}>
                                <div className={styles.empty}>No documents (Coming Soon)</div>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <div className={styles.footer}>
                <button className={styles.refreshBtn} onClick={fetchDatasets} title="Refresh Data">
                    🔄 Refresh
                </button>
            </div>
        </div>
    );
};
