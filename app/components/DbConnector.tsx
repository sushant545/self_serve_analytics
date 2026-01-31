'use client';

import React, { useState } from 'react';
import styles from './DbConnector.module.css';

export const DbConnector = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [formData, setFormData] = useState({
        host: '', port: '5432', database: '', user: '', password: ''
    });
    const [status, setStatus] = useState('');
    const [loading, setLoading] = useState(false);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setStatus('Connecting...');

        try {
            const res = await fetch('/api/connect-db', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            const data = await res.json();

            if (!res.ok) throw new Error(data.error || 'Connection failed');

            setStatus('Connected successfully');
            setTimeout(() => setIsOpen(false), 2000);
        } catch (err: any) {
            setStatus(`Error: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={styles.container}>
            <button className={styles.toggleBtn} onClick={() => setIsOpen(!isOpen)}>
                {isOpen ? 'Close' : 'Connect DB'}
            </button>

            {isOpen && (
                <form className={styles.form} onSubmit={handleSubmit}>
                    <input name="host" placeholder="Host" value={formData.host} onChange={handleChange} className={styles.input} required />
                    <input name="port" placeholder="Port" value={formData.port} onChange={handleChange} className={styles.input} required />
                    <input name="database" placeholder="Database" value={formData.database} onChange={handleChange} className={styles.input} required />
                    <input name="user" placeholder="User" value={formData.user} onChange={handleChange} className={styles.input} required />
                    <input name="password" type="password" placeholder="Password" value={formData.password} onChange={handleChange} className={styles.input} required />

                    <button type="submit" className={styles.submitBtn} disabled={loading}>
                        {loading ? 'Connecting...' : 'Connect'}
                    </button>

                    {status && <div className={styles.status}>{status}</div>}
                </form>
            )}
        </div>
    );
};
