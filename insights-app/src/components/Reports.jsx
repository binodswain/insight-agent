import { useState, useCallback, useRef } from "react";
import {
    ReactFlow,
    applyNodeChanges,
    applyEdgeChanges,
    Background,
    Controls,
    MiniMap,
    ReactFlowProvider,
    useReactFlow,
} from "@xyflow/react";
import {
    BarChart3,
    Save,
    FolderOpen,
    Trash2,
    Download,
    Plus,
    Play,
} from "lucide-react";
import toast, { Toaster } from "react-hot-toast";
import { ConfirmModal, InputModal, SelectModal } from "./Modal";
import "@xyflow/react/dist/style.css";
import { nodeTypes } from "./report-nodes";
import "./report-nodes/nodes.css";
import "./Reports.css";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

function ReportsContent() {
    const [nodes, setNodes] = useState([]);
    const [edges, setEdges] = useState([]);
    const [reportName, setReportName] = useState("Untitled Report");
    const [isSaving, setIsSaving] = useState(false);
    const nodeIdCounter = useRef(0);
    const { fitView } = useReactFlow();

    // Modal states
    const [confirmModal, setConfirmModal] = useState({
        isOpen: false,
        onConfirm: null,
        title: "",
        message: "",
    });
    const [selectModal, setSelectModal] = useState({
        isOpen: false,
        options: [],
        onSelect: null,
        title: "",
        message: "",
    });
    const [inputModal, setInputModal] = useState({
        isOpen: false,
        onSubmit: null,
        title: "",
        placeholder: "",
    });

    // Load panel state
    const [isLoadPanelOpen, setIsLoadPanelOpen] = useState(false);
    const [savedReports, setSavedReports] = useState([]);
    const [selectedReportId, setSelectedReportId] = useState(null);

    // Get username and session from localStorage
    const username = localStorage.getItem("app_username") || "user";
    const sessionId =
        localStorage.getItem("chat_session_id") || `session-${Date.now()}`;

    // Node change handler
    const onNodesChange = useCallback(
        (changes) => setNodes((nds) => applyNodeChanges(changes, nds)),
        []
    );

    // Edge change handler
    const onEdgesChange = useCallback(
        (changes) => setEdges((eds) => applyEdgeChanges(changes, eds)),
        []
    );

    // Edge connect handler - removed since we don't need connections anymore
    // Chart nodes are self-contained and don't require edge connections

    // Execute query handler (validate with reporting agent, save SQL, and preview)
    const handleExecuteQuery = useCallback(
        async (nodeId, query) => {
            try {
                // Call validate endpoint instead of /chat
                const vresp = await fetch(`${API_BASE}/reporting/validate`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        query,
                        user_id: username,
                        session_id: sessionId,
                    }),
                });

                if (!vresp.ok)
                    throw new Error(`Validate failed: ${vresp.status}`);
                const vjson = await vresp.json();

                if (!vjson.valid) {
                    // Show error to user
                    setNodes((nds) =>
                        nds.map((n) =>
                            n.id === nodeId
                                ? {
                                      ...n,
                                      data: {
                                          ...n.data,
                                          result: {
                                              error:
                                                  vjson.message ||
                                                  "Validation failed",
                                          },
                                      },
                                  }
                                : n
                        )
                    );
                    return;
                }

                const sqlToSave = vjson.sql || query;
                const previewRows = vjson.preview_rows || [];

                // Update node with SQL and preview
                setNodes((nds) =>
                    nds.map((n) =>
                        n.id === nodeId
                            ? {
                                  ...n,
                                  data: {
                                      ...n.data,
                                      query: sqlToSave,
                                      chartData: previewRows,
                                      columns:
                                          vjson.columns ||
                                          (previewRows[0]
                                              ? Object.keys(previewRows[0])
                                              : []),
                                  },
                              }
                            : n
                    )
                );

                // Optionally save report automatically as untitled
                // For now we update local node; user can click Save to persist via /reports/save
            } catch (error) {
                console.error("Query execution error:", error);
                setNodes((nds) =>
                    nds.map((n) =>
                        n.id === nodeId
                            ? {
                                  ...n,
                                  data: {
                                      ...n.data,
                                      result: {
                                          error:
                                              error.message ||
                                              "Failed to execute query",
                                      },
                                  },
                              }
                            : n
                    )
                );
            }
        },
        [username, sessionId]
    );

    // Query change handler
    const handleQueryChange = useCallback((nodeId, query) => {
        setNodes((nds) =>
            nds.map((node) => {
                if (node.id === nodeId) {
                    return {
                        ...node,
                        data: { ...node.data, query },
                    };
                }
                return node;
            })
        );
    }, []);

    // Chart config change handler
    const handleChartConfigChange = useCallback((nodeId, config) => {
        setNodes((nds) =>
            nds.map((node) => {
                if (node.id === nodeId) {
                    return {
                        ...node,
                        data: { ...node.data, ...config },
                    };
                }
                return node;
            })
        );
    }, []);

    // Delete node handler
    const handleDeleteNode = useCallback((nodeId) => {
        setNodes((nds) => nds.filter((node) => node.id !== nodeId));
        setEdges((eds) =>
            eds.filter(
                (edge) => edge.source !== nodeId && edge.target !== nodeId
            )
        );
    }, []);

    // Add chart node
    const addChartNode = useCallback(() => {
        const id = `chart-${nodeIdCounter.current++}`;
        const newNode = {
            id,
            type: "chart",
            position: {
                x: Math.random() * 400 + 100,
                y: Math.random() * 300 + 50,
            },
            data: {
                label: `Chart ${nodeIdCounter.current}`,
                chartType: "bar",
                chartData: [],
                query: "",
                onExecute: handleExecuteQuery,
                onQueryChange: handleQueryChange,
                onChartConfigChange: handleChartConfigChange,
                onDelete: handleDeleteNode,
            },
        };
        setNodes((nds) => [...nds, newNode]);
        setTimeout(() => fitView({ duration: 200 }), 50);
    }, [
        handleExecuteQuery,
        handleQueryChange,
        handleChartConfigChange,
        handleDeleteNode,
        fitView,
    ]);

    // Save report layout
    const saveReport = useCallback(async () => {
        setIsSaving(true);
        try {
            const reportData = {
                name: reportName,
                nodes: nodes.map((n) => ({
                    id: n.id,
                    type: n.type,
                    position: n.position,
                    width: n.width,
                    height: n.height,
                    measured: n.measured,
                    style: n.style,
                    data: {
                        label: n.data.label,
                        query: n.data.query,
                        naturalLanguageQuery: n.data.naturalLanguageQuery,
                        chartType: n.data.chartType,
                        xAxis: n.data.xAxis,
                        yAxis: n.data.yAxis,
                        chartData: n.data.chartData,
                        columns: n.data.columns,
                    },
                })),
                edges: edges.map((e) => ({
                    id: e.id,
                    source: e.source,
                    target: e.target,
                    type: e.type,
                    animated: e.animated,
                    style: e.style,
                    label: e.label,
                })),
                user_id: username,
                session_id: sessionId,
            };

            // Save to backend API
            const response = await fetch(`${API_BASE}/reports/save`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(reportData),
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const result = await response.json();
            toast.success(result.message || "Report saved successfully!");
        } catch (error) {
            console.error("Save error:", error);
            toast.error("Failed to save report: " + error.message);
        } finally {
            setIsSaving(false);
        }
    }, [reportName, nodes, edges, username, sessionId]);

    // Open load panel and fetch reports
    const openLoadPanel = useCallback(async () => {
        setIsLoadPanelOpen(true);
        try {
            // Fetch list of reports from backend
            const listResponse = await fetch(
                `${API_BASE}/reports/list?user_id=${username}&session_id=${sessionId}`
            );

            if (!listResponse.ok) {
                throw new Error(`HTTP error! status: ${listResponse.status}`);
            }

            const { reports } = await listResponse.json();
            setSavedReports(reports || []);
        } catch (error) {
            console.error("Load error:", error);
            toast.error("Failed to load reports: " + error.message);
        }
    }, [username, sessionId]);

    // Load specific report
    const loadSpecificReport = useCallback(
        async (reportMeta) => {
            try {
                // Fetch full report data
                const reportResponse = await fetch(
                    `${API_BASE}/reports/${reportMeta.report_id}?user_id=${username}&session_id=${sessionId}`
                );

                if (!reportResponse.ok) {
                    throw new Error(
                        `HTTP error! status: ${reportResponse.status}`
                    );
                }

                const report = await reportResponse.json();
                setReportName(report.name);

                // Restore nodes with handlers
                const restoredNodes = report.nodes.map((node) => ({
                    ...node,
                    data: {
                        ...node.data,
                        onExecute: handleExecuteQuery,
                        onQueryChange: handleQueryChange,
                        onChartConfigChange: handleChartConfigChange,
                        onDelete: handleDeleteNode,
                        chartData: [],
                    },
                }));

                setNodes(restoredNodes);
                setEdges(report.edges);

                setTimeout(() => fitView({ duration: 200 }), 50);
                toast.success(`Report "${report.name}" loaded successfully`);
                setIsLoadPanelOpen(false);
            } catch (error) {
                console.error("Load error:", error);
                toast.error("Failed to load report: " + error.message);
            }
        },
        [
            username,
            sessionId,
            handleExecuteQuery,
            handleQueryChange,
            handleChartConfigChange,
            handleDeleteNode,
            fitView,
        ]
    );

    // Delete report
    const handleDeleteReport = useCallback(
        async (reportId, reportName) => {
            setConfirmModal({
                isOpen: true,
                title: "Delete Report",
                message: `Are you sure you want to delete "${reportName}"? This action cannot be undone.`,
                onConfirm: async () => {
                    try {
                        const response = await fetch(
                            `${API_BASE}/reports/${reportId}?user_id=${username}&session_id=${sessionId}`,
                            {
                                method: "DELETE",
                            }
                        );

                        if (!response.ok) {
                            throw new Error(
                                `HTTP error! status: ${response.status}`
                            );
                        }

                        toast.success(
                            `Report "${reportName}" deleted successfully`
                        );

                        // If the deleted report was selected, clear it
                        if (selectedReportId === reportId) {
                            setSelectedReportId(null);
                            setNodes([]);
                            setEdges([]);
                            setReportName("Untitled Report");
                        }

                        // Refresh the reports list
                        openLoadPanel();
                    } catch (error) {
                        console.error("Delete error:", error);
                        toast.error(
                            "Failed to delete report: " + error.message
                        );
                    }
                },
            });
        },
        [username, sessionId, selectedReportId, openLoadPanel]
    );

    // Execute report (REST endpoint)
    const executeReport = useCallback(async () => {
        // Use the currently selected report ID
        if (!selectedReportId) {
            toast.error("No report loaded. Please load a report first.");
            return;
        }

        try {
            const response = await fetch(
                `${API_BASE}/reports/${selectedReportId}/execute?user_id=${username}&session_id=${sessionId}`
            );

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const result = await response.json();

            if (result.status !== "success") {
                throw new Error(result.detail || "Execution failed");
            }

            // Update nodes with chart data (key-value pairs where key is chart_id, value is chartData)
            const chartDataMap = result.data || {};

            setNodes((nds) =>
                nds.map((n) => {
                    if (n.id in chartDataMap) {
                        return {
                            ...n,
                            data: {
                                ...n.data,
                                chartData: chartDataMap[n.id],
                            },
                        };
                    }
                    return n;
                })
            );

            // Show error message if there were any errors
            if (result.errors && Object.keys(result.errors).length > 0) {
                const errorMessages = Object.entries(result.errors)
                    .map(([chartId, error]) => `${chartId}: ${error}`)
                    .join(", ");
                toast.warning(`Report executed with errors: ${errorMessages}`);
            } else {
                toast.success("Report executed successfully");
            }
        } catch (error) {
            console.error("Execute report error", error);
            toast.error(
                "Failed to execute report: " + (error.message || error)
            );
        }
    }, [username, sessionId, selectedReportId]);

    // Clear all
    const clearAll = useCallback(() => {
        setConfirmModal({
            isOpen: true,
            title: "Clear Report",
            message:
                "Are you sure you want to clear all nodes and edges? This action cannot be undone.",
            onConfirm: () => {
                setNodes([]);
                setEdges([]);
                setReportName("Untitled Report");
                nodeIdCounter.current = 0;
                toast.success("Report cleared");
            },
        });
    }, []);

    // Export as JSON
    const exportReport = useCallback(() => {
        const reportData = {
            name: reportName,
            nodes,
            edges,
            timestamp: new Date().toISOString(),
        };

        const blob = new Blob([JSON.stringify(reportData, null, 2)], {
            type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${reportName.replace(/\s+/g, "_")}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }, [reportName, nodes, edges]);

    return (
        <div className="reports-container">
            <Toaster
                position="top-right"
                toastOptions={{
                    duration: 4000,
                    style: {
                        background: "#363636",
                        color: "#fff",
                    },
                    success: {
                        duration: 3000,
                        iconTheme: {
                            primary: "#10b981",
                            secondary: "#fff",
                        },
                    },
                    error: {
                        duration: 5000,
                        iconTheme: {
                            primary: "#ef4444",
                            secondary: "#fff",
                        },
                    },
                }}
            />

            {/* Modals */}
            <ConfirmModal
                isOpen={confirmModal.isOpen}
                onClose={() =>
                    setConfirmModal({ ...confirmModal, isOpen: false })
                }
                onConfirm={confirmModal.onConfirm}
                title={confirmModal.title}
                message={confirmModal.message}
            />

            <SelectModal
                isOpen={selectModal.isOpen}
                onClose={() =>
                    setSelectModal({ ...selectModal, isOpen: false })
                }
                onSelect={selectModal.onSelect}
                title={selectModal.title}
                message={selectModal.message}
                options={selectModal.options}
            />

            <InputModal
                isOpen={inputModal.isOpen}
                onClose={() => setInputModal({ ...inputModal, isOpen: false })}
                onSubmit={inputModal.onSubmit}
                title={inputModal.title}
                placeholder={inputModal.placeholder}
            />

            <div className="reports-toolbar">
                <div className="toolbar-left">
                    <input
                        type="text"
                        value={reportName}
                        onChange={(e) => setReportName(e.target.value)}
                        className="report-name-input"
                        placeholder="Report name"
                    />
                    <button
                        onClick={saveReport}
                        className="toolbar-btn save-btn-green"
                        disabled={isSaving}
                        title="Save Report"
                    >
                        <Save size={18} />
                        <span>{isSaving ? "Saving..." : "Save"}</span>
                    </button>
                </div>
                <div className="toolbar-center"></div>
                <div className="toolbar-right">
                    <button
                        onClick={addChartNode}
                        className="toolbar-btn primary-btn"
                        title="Add Chart Node"
                    >
                        <BarChart3 size={18} />
                        <span>Add Chart</span>
                    </button>
                    <button
                        onClick={openLoadPanel}
                        className="toolbar-btn"
                        title="Load Report"
                    >
                        <FolderOpen size={18} />
                        <span>Load</span>
                    </button>
                    <button
                        onClick={executeReport}
                        className="toolbar-btn"
                        title="Execute Report"
                    >
                        <Play size={18} />
                        <span>Execute</span>
                    </button>
                    <button
                        onClick={exportReport}
                        className="toolbar-btn"
                        title="Export as JSON"
                    >
                        <Download size={18} />
                        <span>Export</span>
                    </button>
                    <button
                        onClick={clearAll}
                        className="toolbar-btn danger"
                        title="Clear All"
                    >
                        <Trash2 size={18} />
                        <span>Clear</span>
                    </button>
                </div>
            </div>

            <div className="reports-flow-container">
                <ReactFlow
                    nodes={nodes}
                    edges={edges}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    nodeTypes={nodeTypes}
                    fitView
                    minZoom={0.2}
                    maxZoom={2}
                >
                    <Background color="#e5e7eb" gap={16} />
                    <Controls />
                    <MiniMap
                        nodeColor={(node) => {
                            return node.type === "query"
                                ? "#3b82f6"
                                : "#10b981";
                        }}
                        style={{
                            background: "#f9fafb",
                            border: "1px solid #e5e7eb",
                        }}
                    />
                </ReactFlow>

                {nodes.length === 0 && (
                    <div className="empty-state">
                        <div className="empty-state-content">
                            <Plus size={48} className="empty-icon" />
                            <h3>Start Building Your Report</h3>
                            <p>
                                Add chart nodes with built-in queries to fetch
                                and visualize data
                            </p>
                            <div className="empty-actions">
                                <button
                                    onClick={addChartNode}
                                    className="empty-btn primary"
                                >
                                    <BarChart3 size={20} />
                                    Add Chart
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Load Reports Panel */}
            {isLoadPanelOpen && (
                <>
                    <div
                        className="load-panel-overlay"
                        onClick={() => setIsLoadPanelOpen(false)}
                    />
                    <aside className="load-panel">
                        <div className="load-panel-header">
                            <h2>Load Report</h2>
                            <button
                                onClick={() => setIsLoadPanelOpen(false)}
                                className="close-panel-btn"
                            >
                                <svg
                                    width="20"
                                    height="20"
                                    viewBox="0 0 20 20"
                                    fill="none"
                                >
                                    <path
                                        d="M15 5L5 15M5 5L15 15"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                    />
                                </svg>
                            </button>
                        </div>
                        <div className="load-panel-content">
                            {savedReports.length === 0 ? (
                                <div className="load-panel-empty">
                                    <p>No saved reports found</p>
                                </div>
                            ) : (
                                <ul className="reports-list">
                                    {savedReports.map((report) => (
                                        <li key={report.report_id}>
                                            <button
                                                className={`report-item ${
                                                    selectedReportId ===
                                                    report.report_id
                                                        ? "selected"
                                                        : ""
                                                }`}
                                                onClick={() => {
                                                    setSelectedReportId(
                                                        report.report_id
                                                    );
                                                    loadSpecificReport(report);
                                                }}
                                            >
                                                <span className="report-name">
                                                    {report.name}
                                                </span>
                                                <span className="report-nodes">
                                                    {report.node_count} nodes
                                                </span>
                                            </button>
                                            <button
                                                className="report-delete-btn"
                                                title="Delete Report"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleDeleteReport(
                                                        report.report_id,
                                                        report.name
                                                    );
                                                }}
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </aside>
                </>
            )}
        </div>
    );
}

export default function Reports() {
    return (
        <ReactFlowProvider>
            <ReportsContent />
        </ReactFlowProvider>
    );
}
