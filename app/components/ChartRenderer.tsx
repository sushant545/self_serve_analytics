'use client';

import React, { useMemo } from 'react';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    AreaChart,
    Area,
    PieChart,
    Pie,
    Cell
} from 'recharts';
import styles from './ChartRenderer.module.css';

interface Props {
    type: string;
    data: any[];
    config: any;
}

const COLORS = ['#8b5cf6', '#ec4899', '#3b82f6', '#10b981', '#f59e0b', '#ef4444'];

export const ChartRenderer: React.FC<Props> = ({ type, data, config }) => {
    const chartData = useMemo(() => {
        if (!data || data.length === 0) return null;

        // Auto-detect columns
        const columns = Object.keys(data[0] || {});
        let xField = config?.x;
        let yField = config?.y;

        if (!xField || !columns.includes(xField)) xField = columns[0];
        if (!yField || !columns.includes(yField)) yField = columns.length > 1 ? columns[1] : columns[0];

        // Check if X is date
        const firstValue = data[0][xField];
        const isDate = typeof firstValue === 'string' && (firstValue.includes('T') || firstValue.includes('-'));

        // Process data for Recharts
        // If it's a date, we might want to format it for display in the axis
        const processed = data.map(row => ({
            ...row,
            _x: row[xField],
            _y: Number(row[yField]) // Ensure numeric
        }));

        return {
            data: processed,
            xField,
            yField,
            isDate
        };
    }, [data, config]);

    if (!chartData) {
        return <div className={styles.noChart}>No data available to render chart</div>;
    }

    const { data: processedData, xField, yField, isDate } = chartData;

    const formatDate = (value: string) => {
        if (!value) return '';
        try {
            const d = new Date(value);
            return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
        } catch {
            return value;
        }
    };

    const formatNumber = (value: number) => {
        if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
        if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
        return value.toLocaleString();
    };

    // Custom Tooltip
    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className={styles.tooltip}>
                    <p className={styles.tooltipLabel}>
                        {isDate ? formatDate(label) : label}
                    </p>
                    <p className={styles.tooltipValue}>
                        {yField}: <span className={styles.tooltipNumber}>{formatNumber(payload[0].value)}</span>
                    </p>
                </div>
            );
        }
        return null;
    };

    const commonProps = {
        data: processedData,
        margin: { top: 10, right: 30, left: 0, bottom: 0 }
    };

    const renderChart = () => {
        switch (type) {
            case 'bar':
                return (
                    <BarChart {...commonProps}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                        <XAxis
                            dataKey="_x"
                            stroke="#94a3b8"
                            tick={{ fill: '#94a3b8', fontSize: 12 }}
                            tickFormatter={isDate ? (val) => new Date(val).toLocaleDateString(undefined, { month: 'short', year: '2-digit' }) : undefined}
                            tickLine={false}
                            axisLine={false}
                        />
                        <YAxis
                            stroke="#94a3b8"
                            tick={{ fill: '#94a3b8', fontSize: 12 }}
                            tickFormatter={formatNumber}
                            tickLine={false}
                            axisLine={false}
                        />
                        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
                        <Bar dataKey="_y" fill="url(#colorGradient)" radius={[4, 4, 0, 0]} animationDuration={1000}>
                            {processedData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                        </Bar>
                    </BarChart>
                );

            case 'line':
            case 'area':
                return (
                    <AreaChart {...commonProps}>
                        <defs>
                            <linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4} />
                                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                        <XAxis
                            dataKey="_x"
                            stroke="#94a3b8"
                            tick={{ fill: '#94a3b8', fontSize: 12 }}
                            tickFormatter={isDate ? (val) => new Date(val).toLocaleDateString(undefined, { month: 'short', year: '2-digit' }) : undefined}
                            tickLine={false}
                            axisLine={false}
                        />
                        <YAxis
                            stroke="#94a3b8"
                            tick={{ fill: '#94a3b8', fontSize: 12 }}
                            tickFormatter={formatNumber}
                            tickLine={false}
                            axisLine={false}
                        />
                        <Tooltip content={<CustomTooltip />} />
                        <Area
                            type="monotone"
                            dataKey="_y"
                            stroke="#8b5cf6"
                            strokeWidth={3}
                            fillOpacity={1}
                            fill="url(#colorGradient)"
                            animationDuration={1500}
                        />
                    </AreaChart>
                );

            case 'pie':
                return (
                    <PieChart>
                        <Pie
                            data={processedData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="_y"
                            nameKey="_x"
                        >
                            {processedData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                        </Pie>
                        <Tooltip />
                        <Legend verticalAlign="bottom" height={36} />
                    </PieChart>
                );

            default:
                return <div className={styles.noChart}>Unsupported chart type</div>;
        }
    };

    return (
        <div className={styles.chartContainer}>
            <ResponsiveContainer width="100%" height="100%">
                {renderChart()}
            </ResponsiveContainer>
        </div>
    );
};
