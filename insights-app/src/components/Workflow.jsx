import { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
    Play,
    CheckCircle,
    AlertCircle,
    Loader2,
    Copy,
    Download,
    Database,
    Package,
    AlertTriangle,
    Users,
    RefreshCw,
} from "lucide-react";
import "./Workflow.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

const WORKFLOWS = [
    {
        id: "data-quality",
        name: "Data Quality Audit",
        endpoint: "/workflow/data-quality",
        icon: Database,
    },
    {
        id: "inventory-health",
        name: "Inventory Health Check",
        endpoint: "/workflow/inventory-health",
        icon: Package,
    },
    {
        id: "order-anomaly",
        name: "Order Anomaly Detection",
        endpoint: "/workflow/order-anomaly",
        icon: AlertTriangle,
    },
    {
        id: "customer-insight",
        name: "Customer Segmentation",
        endpoint: "/workflow/customer-insight",
        icon: Users,
    },
];

export default function Workflow() {
    const [selectedWorkflow, setSelectedWorkflow] = useState(WORKFLOWS[0]);
    const [isRunning, setIsRunning] = useState(false);
    const [progress, setProgress] = useState([]);
    const [logs, setLogs] = useState([]);
    const [report, setReport] = useState(null);
    const [error, setError] = useState(null);
    const [sessionId, setSessionId] = useState(null);
    const [viewMode, setViewMode] = useState("brief"); // "brief" or "full"
    const progressEndRef = useRef(null);
    const logsEndRef = useRef(null);
    const eventSourceRef = useRef(null);

    // Auto-scroll to bottom when new progress items appear
    useEffect(() => {
        progressEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [progress]);

    // Auto-scroll logs to bottom
    useEffect(() => {
        logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [logs]);

    // Cleanup event source on unmount
    useEffect(() => {
        return () => {
            if (eventSourceRef.current) {
                eventSourceRef.current.close();
            }
        };
    }, []);

    const startWorkflow = async () => {
        setIsRunning(true);
        setProgress([]);
        setLogs([]);
        setReport(null);
        setError(null);
        setSessionId(null);

        try {
            // Use fetch with streaming
            const response = await fetch(
                `${API_URL}${selectedWorkflow.endpoint}`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        user_id: "workflow_user",
                        session_id: null, // Let backend generate
                    }),
                }
            );

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();

            let buffer = "";

            while (true) {
                const { value, done } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split("\n");
                buffer = lines.pop() || "";

                for (const line of lines) {
                    if (line.startsWith("data: ")) {
                        try {
                            const eventData = JSON.parse(line.slice(6));
                            handleStreamEvent(eventData);
                        } catch (e) {
                            console.error("Error parsing event:", e);
                        }
                    }
                }
            }
        } catch (err) {
            console.error("Workflow error:", err);
            setError(err.message);
            setProgress((prev) => [
                ...prev,
                {
                    type: "error",
                    agent: "System",
                    message: `Error: ${err.message}`,
                    timestamp: new Date().toISOString(),
                },
            ]);
        } finally {
            setIsRunning(false);
        }
    };

    const handleStreamEvent = (eventData) => {
        console.log("Stream event:", eventData);
        const timestamp = new Date().toISOString();

        // Add to logs
        const logMessage = `[${new Date().toLocaleTimeString()}] ${eventData.type.toUpperCase()}: ${
            eventData.message || JSON.stringify(eventData)
        }`;
        setLogs((prev) => [...prev, logMessage]);

        if (eventData.type === "start") {
            setSessionId(eventData.session_id);
            setProgress([
                {
                    status: "complete",
                    step: "Initializing",
                    message: "Workflow started",
                    timestamp,
                    isFinal: true,
                },
            ]);
        } else if (eventData.type === "progress") {
            setProgress((prev) => {
                const newProgress = [...prev];

                // Add new progress item with is_final flag
                newProgress.push({
                    status: "active",
                    agent: eventData.agent,
                    message: eventData.message,
                    timestamp,
                    isFinal: eventData.is_final || false,
                });

                return newProgress;
            });
        } else if (eventData.type === "complete") {
            setSessionId(eventData.session_id);
            setProgress((prev) => [
                ...prev.map((p) => ({
                    ...p,
                    status: p.status === "active" ? "complete" : p.status,
                })),
                {
                    status: "complete",
                    agent: "System",
                    message: "Report complete",
                    timestamp,
                    isFinal: true,
                },
            ]);

            // Store the final report
            if (eventData.data) {
                setReport(eventData.data);
            }
        } else if (eventData.type === "error") {
            setError(eventData.message);
            setProgress((prev) => [
                ...prev,
                {
                    status: "error",
                    agent: "System",
                    message: eventData.message,
                    timestamp,
                    isFinal: true,
                },
            ]);
        }
    };

    const getProgressIcon = (status) => {
        if (status === "complete")
            return <CheckCircle className="icon-success" size={24} />;
        if (status === "active")
            return <Loader2 className="icon-spinner" size={24} />;
        if (status === "error")
            return <AlertTriangle className="icon-warning" size={24} />;
        return <div className="icon-pending" />;
    };

    const copyToClipboard = () => {
        if (report) {
            const text = report.report || JSON.stringify(report, null, 2);
            navigator.clipboard.writeText(text);
        }
    };

    const exportReport = () => {
        if (report) {
            const text = report.report || JSON.stringify(report, null, 2);
            const blob = new Blob([text], { type: "text/markdown" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `${selectedWorkflow.id}-report-${new Date()
                .toISOString()
                .slice(0, 10)}.md`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }
    };

    return (
        <div className="workflow-layout">
            {/* Sidebar Navigation */}
            <aside className="workflow-nav-sidebar">
                <nav className="workflow-nav">
                    {WORKFLOWS.map((workflow) => {
                        const Icon = workflow.icon;
                        return (
                            <button
                                key={workflow.id}
                                className={`workflow-nav-item ${
                                    selectedWorkflow.id === workflow.id
                                        ? "active"
                                        : ""
                                }`}
                                onClick={() => setSelectedWorkflow(workflow)}
                                disabled={isRunning}
                            >
                                <Icon size={20} />
                                <span>{workflow.name}</span>
                            </button>
                        );
                    })}
                </nav>

                <div className="nav-footer">
                    <button
                        className={`run-workflow-button ${
                            isRunning ? "running" : ""
                        }`}
                        onClick={startWorkflow}
                        disabled={isRunning}
                    >
                        {isRunning ? (
                            <>
                                <Loader2 className="spinner" size={20} />
                                Running Workflow...
                            </>
                        ) : (
                            <>Run Workflow</>
                        )}
                    </button>
                </div>
            </aside>

            {/* Center Panel: Workflow Progress & Logs */}
            <aside className="workflow-progress-panel">
                <div className="progress-header">
                    <h2 className="section-title">Workflow Progress</h2>
                    <div className="view-toggle">
                        <button
                            className={`toggle-btn ${viewMode === "brief" ? "active" : ""}`}
                            onClick={() => setViewMode("brief")}
                        >
                            Brief
                        </button>
                        <button
                            className={`toggle-btn ${viewMode === "full" ? "active" : ""}`}
                            onClick={() => setViewMode("full")}
                        >
                            Full
                        </button>
                    </div>
                </div>

                <div className="workflow-progress-section">
                    <div className="progress-timeline">
                        {progress.length === 0 ? (
                            <div className="empty-state">
                                <p>No workflow running</p>
                            </div>
                        ) : (
                            progress
                                .filter((step) => viewMode === "full" || step.isFinal)
                                .map((step, index, filteredArray) => (
                                    <div key={index} className="timeline-item">
                                        <div className="timeline-icon-wrapper">
                                            {getProgressIcon(step.status)}
                                            {index < filteredArray.length - 1 && (
                                                <div className="timeline-line" />
                                            )}
                                        </div>
                                        <div className="timeline-content">
                                            <p className="timeline-step">
                                                {step.agent || "System"}
                                            </p>
                                            <div className="timeline-message markdown-content">
                                                <ReactMarkdown
                                                    remarkPlugins={[remarkGfm]}
                                                >
                                                    {step.message}
                                                </ReactMarkdown>
                                            </div>
                                        </div>
                                    </div>
                                ))
                        )}
                        <div ref={progressEndRef} />
                    </div>
                    
                    {/* Rerun Workflow Button - Show when error occurred */}
                    {error && !isRunning && (
                        <div className="rerun-workflow-container">
                            <button
                                className="rerun-workflow-button"
                                onClick={startWorkflow}
                            >
                                <RefreshCw size={16} />
                                Rerun Workflow
                            </button>
                        </div>
                    )}
                </div>

                {/* Live Log Feed */}
                <div className="live-log-section">
                    <div className="log-header">
                        <h3 className="log-title">Live Log</h3>
                    </div>
                    <div className="log-content">
                        {logs.length === 0 ? (
                            <p className="log-empty">
                                No logs yet. Start a workflow to see live
                                updates.
                            </p>
                        ) : (
                            <>
                                {logs.map((log, index) => (
                                    <p key={index} className="log-line">
                                        {log}
                                    </p>
                                ))}
                                <div ref={logsEndRef} />
                            </>
                        )}
                    </div>
                </div>
            </aside>

            {/* Right Panel: Report Display */}
            <main className="workflow-main">
                {/* Header with Report label and action buttons */}
                <div className="report-tabs">
                    <div className="tab-label">Report</div>
                    <div className="tab-actions">
                        <button
                            className="toolbar-button"
                            onClick={copyToClipboard}
                            disabled={!report}
                        >
                            <Copy size={16} />
                            Copy
                        </button>
                        <button
                            className="toolbar-button"
                            onClick={exportReport}
                            disabled={!report}
                        >
                            <Download size={16} />
                            Export
                        </button>
                    </div>
                </div>

                {/* Report Content */}
                <div className="report-container">
                    {report ? (
                        <div className="report-body markdown-content">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                {report.report ||
                                    JSON.stringify(report, null, 2)}
                            </ReactMarkdown>
                        </div>
                    ) : (
                        <div className="report-empty">
                            <p>
                                Select a workflow and click "Run Workflow" to
                                generate a report.
                            </p>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
