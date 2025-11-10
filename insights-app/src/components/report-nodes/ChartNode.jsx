import { memo, useState } from "react";
import { Handle, Position } from "@xyflow/react";
import {
    BarChart,
    Bar,
    LineChart,
    Line,
    PieChart,
    Pie,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
    Cell,
} from "recharts";
import {
    BarChart3,
    LineChart as LineChartIcon,
    PieChart as PieChartIcon,
    AreaChartIcon,
    Trash2,
    Play,
    Loader2,
} from "lucide-react";

const CHART_TYPES = [
    { id: "bar", label: "Bar Chart", icon: BarChart3 },
    { id: "line", label: "Line Chart", icon: LineChartIcon },
    { id: "pie", label: "Pie Chart", icon: PieChartIcon },
    { id: "area", label: "Area Chart", icon: AreaChartIcon },
];

const COLORS = [
    "#3b82f6",
    "#60a5fa",
    "#93c5fd",
    "#2563eb",
    "#1d4ed8",
    "#1e40af",
    "#1e3a8a",
    "#172554",
];

const ChartNode = memo(({ id, data, selected }) => {
    const [chartType, setChartType] = useState(data.chartType || "bar");
    const [selectedX, setSelectedX] = useState(data.xAxis || "");
    const [selectedY, setSelectedY] = useState(data.yAxis || "");
    const [query, setQuery] = useState(data.query || "");
    const [naturalLanguageQuery, setNaturalLanguageQuery] = useState(
        data.naturalLanguageQuery || ""
    );
    const [isExecuting, setIsExecuting] = useState(false);

    const chartData = data.chartData || [];
    const columns = chartData.length > 0 ? Object.keys(chartData[0]) : [];

    const handleDelete = () => {
        if (data.onDelete) {
            data.onDelete(id);
        }
    };

    const handleValidate = async () => {
        if (!query.trim() || isExecuting) return;

        setIsExecuting(true);
        try {
            // Save the natural language query BEFORE execution
            const nlQuery = query;
            setNaturalLanguageQuery(nlQuery);

            if (data.onExecute) {
                await data.onExecute(id, query);
            }

            // Note: Do NOT call onChartConfigChange here
            // The handleExecuteQuery function already updates the node with the SQL
            // and handleChartConfigChange in the parent will overwrite it with NL query
            // Instead, let the parent component handle the state update
        } catch (error) {
            console.error("Validation error:", error);
        } finally {
            setIsExecuting(false);
        }
    };

    const handleKeyPress = (e) => {
        if (e.key === "Enter" && e.ctrlKey) {
            handleValidate();
        }
    };

    const handleQueryChange = (e) => {
        const newQuery = e.target.value;
        setQuery(newQuery);
        if (data.onQueryChange) {
            data.onQueryChange(id, newQuery);
        }
    };

    const handleChartTypeChange = (newType) => {
        setChartType(newType);
        if (data.onChartConfigChange) {
            data.onChartConfigChange(id, {
                chartType: newType,
                xAxis: selectedX,
                yAxis: selectedY,
                query,
            });
        }
    };

    const handleAxisChange = (axis, value) => {
        const updates = {
            chartType,
            xAxis: selectedX,
            yAxis: selectedY,
            query,
        };
        if (axis === "x") {
            setSelectedX(value);
            updates.xAxis = value;
        } else {
            setSelectedY(value);
            updates.yAxis = value;
        }
        if (data.onChartConfigChange) {
            data.onChartConfigChange(id, updates);
        }
    };

    const renderChart = () => {
        if (!chartData || chartData.length === 0) {
            return (
                <div className="chart-empty">
                    <p>No data available</p>
                    <p className="text-xs text-gray-500">
                        Enter a query and click Validate to fetch data
                    </p>
                </div>
            );
        }

        if (!selectedX || !selectedY) {
            return (
                <div className="chart-empty">
                    <p>Select axes to display chart</p>
                </div>
            );
        }

        const chartProps = {
            data: chartData,
            margin: { top: 5, right: 20, left: 0, bottom: 5 },
        };

        switch (chartType) {
            case "bar":
                return (
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart {...chartProps}>
                            <CartesianGrid
                                strokeDasharray="3 3"
                                stroke="#e2e8f0"
                            />
                            <XAxis
                                dataKey={selectedX}
                                fontSize={11}
                                stroke="#64748b"
                            />
                            <YAxis fontSize={11} stroke="#64748b" />
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: "white",
                                    border: "1px solid #e2e8f0",
                                    borderRadius: "0.375rem",
                                }}
                            />
                            <Bar
                                dataKey={selectedY}
                                fill="rgba(59, 130, 246, 0.8)"
                                radius={[4, 4, 0, 0]}
                            />
                        </BarChart>
                    </ResponsiveContainer>
                );
            case "line":
                return (
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart {...chartProps}>
                            <CartesianGrid
                                strokeDasharray="3 3"
                                stroke="#e2e8f0"
                            />
                            <XAxis
                                dataKey={selectedX}
                                fontSize={11}
                                stroke="#64748b"
                            />
                            <YAxis fontSize={11} stroke="#64748b" />
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: "white",
                                    border: "1px solid #e2e8f0",
                                    borderRadius: "0.375rem",
                                }}
                            />
                            <Line
                                type="monotone"
                                dataKey={selectedY}
                                stroke="#3b82f6"
                                strokeWidth={2}
                                dot={{ fill: "#3b82f6", r: 4 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                );
            case "pie":
                return (
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie
                                data={chartData}
                                dataKey={selectedY}
                                nameKey={selectedX}
                                cx="50%"
                                cy="50%"
                                outerRadius={70}
                                label={(entry) => entry[selectedX]}
                                labelLine={false}
                            >
                                {chartData.map((entry, index) => (
                                    <Cell
                                        key={`cell-${index}`}
                                        fill={COLORS[index % COLORS.length]}
                                    />
                                ))}
                            </Pie>
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: "white",
                                    border: "1px solid #e2e8f0",
                                    borderRadius: "0.375rem",
                                }}
                            />
                        </PieChart>
                    </ResponsiveContainer>
                );
            case "area":
                return (
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart {...chartProps}>
                            <CartesianGrid
                                strokeDasharray="3 3"
                                stroke="#e2e8f0"
                            />
                            <XAxis
                                dataKey={selectedX}
                                fontSize={11}
                                stroke="#64748b"
                            />
                            <YAxis fontSize={11} stroke="#64748b" />
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: "white",
                                    border: "1px solid #e2e8f0",
                                    borderRadius: "0.375rem",
                                }}
                            />
                            <Area
                                type="monotone"
                                dataKey={selectedY}
                                stroke="#3b82f6"
                                fill="#3b82f6"
                                fillOpacity={0.4}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                );
            default:
                return null;
        }
    };

    return (
        <div className={`chart-node ${selected ? "selected" : ""}`}>
            <div className="chart-node-header">
                <button
                    className="delete-node-btn"
                    onClick={handleDelete}
                    title="Delete node"
                >
                    <Trash2 size={16} />
                </button>
            </div>

            <div className="chart-node-content">
                {/* Query Input Section */}
                <div className="query-section">
                    <textarea
                        value={query}
                        onChange={handleQueryChange}
                        onKeyDown={handleKeyPress}
                        placeholder="Enter your query (natural language or SQL)..."
                        className="query-input-chart"
                        rows={3}
                        disabled={isExecuting}
                    />
                    <button
                        onClick={handleValidate}
                        disabled={!query.trim() || isExecuting}
                        className="validate-btn"
                        title="Validate and fetch data (Ctrl+Enter)"
                    >
                        {isExecuting ? (
                            <>
                                <Loader2 size={16} className="animate-spin" />
                                <span>Validating...</span>
                            </>
                        ) : (
                            <>
                                <span>Validate</span>
                            </>
                        )}
                    </button>
                </div>

                {/* Chart Controls */}
                <div className="chart-controls">
                    <div className="chart-type-selector">
                        <label>Chart Type</label>
                        <div className="chart-type-btn-group">
                            {CHART_TYPES.map((type) => {
                                const IconComponent = type.icon;
                                return (
                                    <button
                                        key={type.id}
                                        className={`chart-type-btn ${
                                            chartType === type.id
                                                ? "active"
                                                : ""
                                        }`}
                                        onClick={() =>
                                            handleChartTypeChange(type.id)
                                        }
                                        title={type.label}
                                    >
                                        <IconComponent size={16} />
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {columns.length > 0 && (
                        <div className="chart-controls-row">
                            <div className="axis-selector">
                                <label>X-Axis</label>
                                <select
                                    value={selectedX}
                                    onChange={(e) =>
                                        handleAxisChange("x", e.target.value)
                                    }
                                    className="axis-select"
                                >
                                    <option value="">Select...</option>
                                    {columns.map((col) => (
                                        <option key={col} value={col}>
                                            {col}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="axis-selector">
                                <label>Y-Axis</label>
                                <select
                                    value={selectedY}
                                    onChange={(e) =>
                                        handleAxisChange("y", e.target.value)
                                    }
                                    className="axis-select"
                                >
                                    <option value="">Select...</option>
                                    {columns.map((col) => (
                                        <option key={col} value={col}>
                                            {col}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    )}
                </div>

                <div className="chart-container">{renderChart()}</div>
            </div>
        </div>
    );
});

ChartNode.displayName = "ChartNode";

export default ChartNode;
