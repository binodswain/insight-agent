import { useState, useEffect, useRef } from "react";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
    Users,
    Play,
    CheckCircle,
    AlertCircle,
    Loader2,
    ShoppingBag,
    MessageSquare,
    Activity,
    Award,
    Target,
    Lightbulb,
    Megaphone
} from "lucide-react";
import "./Workflow.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export default function CustomerInsightWorkflow() {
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
            const response = await fetch(`${API_URL}/workflow/customer-insight`, {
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
        if (agent === "OrderHistoryAnalyzerAgent") return <ShoppingBag className="icon-agent" size={16} />;
        if (agent === "ReviewAnalyzerAgent") return <MessageSquare className="icon-agent" size={16} />;
        if (agent === "BehaviorAnalyzerAgent") return <Activity className="icon-agent" size={16} />;
        if (agent === "ValueSegmenterAgent") return <Award className="icon-agent" size={16} />;
        if (agent === "EngagementSegmenterAgent") return <Target className="icon-agent" size={16} />;
        if (agent === "RecommendationEngineAgent") return <Lightbulb className="icon-agent" size={16} />;
        if (agent === "CampaignPlannerAgent") return <Megaphone className="icon-agent" size={16} />;
        return <Loader2 className="icon-spinner" size={16} />;
    };

    return (
        <div className="workflow-container">
            <div className="workflow-header">
                <Users size={24} />
                <h2>Customer Insight & Segmentation Engine</h2>
            </div>

            <div className="workflow-content">
                <div className="workflow-description">
                    <p>
                        <strong>Customer Insight Engine</strong> provides comprehensive
                        customer analysis and personalization:
                    </p>
                    <ul>
                        <li>🛍️ <strong>Purchase Analysis:</strong> Lifetime value, spending patterns, churn risk detection</li>
                        <li>💬 <strong>Review Analysis:</strong> Sentiment patterns, satisfaction indicators, brand advocates</li>
                        <li>📊 <strong>Behavior Analysis:</strong> Cart patterns, product preferences, engagement metrics</li>
                        <li>🎯 <strong>Value Segmentation:</strong> VIP identification, high-potential customers, revenue tiers</li>
                        <li>📈 <strong>Engagement Segmentation:</strong> Active/At-risk/Dormant lifecycle stages</li>
                        <li>💡 <strong>Personalized Recommendations:</strong> Product suggestions tailored to each segment</li>
                        <li>📢 <strong>Campaign Planning:</strong> Targeted marketing strategies with expected ROI</li>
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
                            Start Customer Insight Analysis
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
                        <h3>👥 Customer Insight Report</h3>

                        <div className="report-section">
                            <h4>📢 Campaign Plans & Marketing Strategy</h4>
                            <div className="report-content markdown-content">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {report.campaign_plans}
                                </ReactMarkdown>
                            </div>
                        </div>

                        <div className="report-section">
                            <h4>💡 Personalized Recommendations</h4>
                            <div className="report-content markdown-content">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {report.personalized_recommendations}
                                </ReactMarkdown>
                            </div>
                        </div>

                        <details className="report-details">
                            <summary>🎯 Value Segmentation</summary>
                            <div className="report-content">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {report.value_segmentation}
                                </ReactMarkdown>
                            </div>
                        </details>

                        <details className="report-details">
                            <summary>📈 Engagement Segmentation</summary>
                            <div className="report-content">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {report.engagement_segmentation}
                                </ReactMarkdown>
                            </div>
                        </details>

                        <details className="report-details">
                            <summary>🛍️ Order History Analysis</summary>
                            <div className="report-content">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {report.order_history}
                                </ReactMarkdown>
                            </div>
                        </details>

                        <details className="report-details">
                            <summary>💬 Review Analysis</summary>
                            <div className="report-content">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {report.review_analysis}
                                </ReactMarkdown>
                            </div>
                        </details>

                        <details className="report-details">
                            <summary>📊 Behavior Analysis</summary>
                            <div className="report-content">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {report.behavior_analysis}
                                </ReactMarkdown>
                            </div>
                        </details>
                    </div>
                )}
            </div>
        </div>
    );
}
