'use client';

import React, { useState } from 'react';
import styles from './FileUploader.module.css';

export const FileUploader = () => {
    const [uploading, setUploading] = useState(false);
    const [status, setStatus] = useState<string>('');

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files || e.target.files.length === 0) return;

        const file = e.target.files[0];
        setUploading(true);
        setStatus('Uploading...');

        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await fetch('/api/upload', {
                method: 'POST',
                body: formData
            });
            const data = await res.json();

            if (!res.ok) throw new Error(data.error || 'Upload failed');

            setStatus(`Uploaded: ${data.tableName} (${data.rowCount} rows)`);
        } catch (err: any) {
            setStatus(`Error: ${err.message}`);
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className={styles.container}>
            <label className={styles.label}>
                {uploading ? 'Uploading...' : 'Upload CSV'}
                <input
                    type="file"
                    accept=".csv"
                    onChange={handleFileChange}
                    disabled={uploading}
                    className={styles.input}
                />
            </label>
            {status && <div className={styles.status}>{status}</div>}
        </div>
    );
};
