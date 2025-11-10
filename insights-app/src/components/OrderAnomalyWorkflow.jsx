import { useState, useEffect, useRef } from "react";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
    Shield,
    Play,
    CheckCircle,
    AlertCircle,
    Loader2,
    Search,
    Calculator,
    AlertTriangle,
    Scale,
    Wrench
} from "lucide-react";
import "./Workflow.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export default function OrderAnomalyWorkflow() {
    const [isRunning, setIsRunning] = useState(false);
    const [progress, setProgress] = useState([]);
    const [report, setReport] = useState(null);
    const [error, setError] = useState(null);
    const [sessionId, setSessionId] = useState(null);
    const progressEndRef = useRef(null);
    const eventSourceRef = useRef(null);

    // Auto-scroll to bottom when new progress items appear
    useEffect(() => {
        progressEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [progress]);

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
        setReport(null);
        setError(null);
        setSessionId(null);

        try {
            // Use fetch with streaming
            const response = await fetch(`${API_URL}/workflow/order-anomaly`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    user_id: "workflow_user",
                    session_id: null, // Let backend generate
                }),
            });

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

        if (eventData.type === "start") {
            setSessionId(eventData.session_id);
            setProgress([
                {
                    type: "start",
                    agent: "System",
                    message: eventData.message,
                    timestamp: new Date().toISOString(),
                },
            ]);
        } else if (eventData.type === "progress") {
            setProgress((prev) => [
                ...prev,
                {
                    type: "progress",
                    agent: eventData.agent,
                    message: eventData.message,
                    timestamp: new Date().toISOString(),
                },
            ]);
        } else if (eventData.type === "complete") {
            setSessionId(eventData.session_id);
            setProgress((prev) => [
                ...prev,
                {
                    type: "complete",
                    agent: "System",
                    message: eventData.message,
                    timestamp: new Date().toISOString(),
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
                    type: "error",
                    agent: "System",
                    message: eventData.message,
                    timestamp: new Date().toISOString(),
                },
            ]);
        }
    };

    const getProgressIcon = (type, agent) => {
        if (type === "error") return <AlertCircle className="icon-error" size={16} />;
        if (type === "complete") return <CheckCircle className="icon-success" size={16} />;
        if (agent === "FraudDetectorAgent") return <Search className="icon-agent" size={16} />;
        if (agent === "CalculationValidatorAgent") return <Calculator className="icon-agent" size={16} />;
        if (agent === "StatusAnomalyDetectorAgent") return <AlertTriangle className="icon-agent" size={16} />;
        if (agent === "RiskClassifierAgent") return <Scale className="icon-agent" size={16} />;
        if (agent === "AutoRemediatorAgent") return <Wrench className="icon-agent" size={16} />;
        return <Loader2 className="icon-spinner" size={16} />;
    };

    return (
        <div className="workflow-container">
            <div className="workflow-header">
                <Shield size={24} />
                <h2>Order Anomaly Detection & Fraud Prevention</h2>
            </div>

            <div className="workflow-content">
                <div className="workflow-description">
                    <p>
                        <strong>Order Anomaly Detection</strong> identifies suspicious patterns
                        and issues in your order data:
                    </p>
                    <ul>
                        <li>🔍 <strong>Fraud Detection:</strong> Identifies suspicious order patterns, unusual quantities, and high-risk behaviors</li>
                        <li>🧮 <strong>Calculation Validation:</strong> Verifies order totals, item prices, and detects arithmetic errors</li>
                        <li>⚠️ <strong>Status Anomalies:</strong> Finds stuck orders, payment mismatches, and fulfillment issues</li>
                        <li>⚖️ <strong>Risk Classification:</strong> Prioritizes issues by risk level and financial impact</li>
                        <li>🔧 <strong>Auto-Remediation:</strong> Automatically fixes safe issues and generates action plans</li>
                    </ul>
                </div>

                <button
                    className={`workflow-start-btn ${isRunning ? "running" : ""}`}
                    onClick={startWorkflow}
                    disabled={isRunning}
                >
                    {isRunning ? (
                        <>
                            <Loader2 className="spinner" size={20} />
                            Running Analysis...
                        </>
                    ) : (
                        <>
                            <Play size={20} />
                            Start Order Anomaly Detection
                        </>
                    )}
                </button>

                {sessionId && (
                    <div className="session-info">
                        <small>Session ID: {sessionId}</small>
                    </div>
                )}

                {error && (
                    <div className="workflow-error">
                        <AlertCircle size={20} />
                        <span>{error}</span>
                    </div>
                )}

                {progress.length > 0 && (
                    <div className="workflow-progress">
                        <h3>Progress</h3>
                        <div className="progress-log">
                            {progress.map((item, index) => (
                                <div
                                    key={index}
                                    className={`progress-item ${item.type}`}
                                >
                                    <div className="progress-icon">
                                        {getProgressIcon(item.type, item.agent)}
                                    </div>
                                    <div className="progress-content">
                                        <div className="progress-agent">{item.agent}</div>
                                        <div className="progress-message">
                                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                                {item.message}
                                            </ReactMarkdown>
                                        </div>
                                        <div className="progress-time">
                                            {new Date(item.timestamp).toLocaleTimeString()}
                                        </div>
                                    </div>
                                </div>
                            ))}
                            <div ref={progressEndRef} />
                        </div>
                    </div>
                )}

                {report && (
                    <div className="workflow-report">
                        <h3>🛡️ Order Anomaly Detection Report</h3>

                        <div className="report-section">
                            <h4>⚖️ Risk Classification & Action Plan</h4>
                            <div className="report-content markdown-content">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {report.risk_classification}
                                </ReactMarkdown>
                            </div>
                        </div>

                        <div className="report-section">
                            <h4>🔧 Auto-Remediation Results</h4>
                            <div className="report-content markdown-content">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {report.auto_remediation}
                                </ReactMarkdown>
                            </div>
                        </div>

                        <details className="report-details">
                            <summary>🔍 Fraud Detection Analysis</summary>
                            <div className="report-content">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {report.fraud_detection}
                                </ReactMarkdown>
                            </div>
                        </details>

                        <details className="report-details">
                            <summary>🧮 Calculation Validation Results</summary>
                            <div className="report-content">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {report.calculation_validation}
                                </ReactMarkdown>
                            </div>
                        </details>

                        <details className="report-details">
                            <summary>⚠️ Status Anomaly Detection</summary>
                            <div className="report-content">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {report.status_anomaly}
                                </ReactMarkdown>
                            </div>
                        </details>
                    </div>
                )}
            </div>
        </div>
    );
}
