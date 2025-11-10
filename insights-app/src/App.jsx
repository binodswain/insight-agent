import { useState, useEffect, useRef } from "react";
import { Routes, Route, Link, useLocation } from "react-router-dom";
import {
    Calendar,
    Workflow,
    FileText,
    Sparkles,
    X,
    Plus,
    Settings,
    MessageSquare,
    Trash2,
    ChevronLeft,
    ChevronRight,
    RefreshCw,
    History,
    Search,
    Send,
} from "lucide-react";
import ERDiagram from "./components/ERDiagram";
import WorkflowComponent from "./components/Workflow";
import InventoryHealthWorkflow from "./components/InventoryHealthWorkflow";
import OrderAnomalyWorkflow from "./components/OrderAnomalyWorkflow";
import CustomerInsightWorkflow from "./components/CustomerInsightWorkflow";
import Reports from "./components/Reports";
import ChatInput from "./components/ChatInput";
import MarkdownMessage from "./components/MarkdownMessage";
import "./App.css";

// Generate UUID v4
function generateUUID() {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(
        /[xy]/g,
        function (c) {
            const r = (Math.random() * 16) | 0;
            const v = c === "x" ? r : (r & 0x3) | 0x8;
            return v.toString(16);
        }
    );
}

// Generate random username
function generateRandomUsername() {
    const adjectives = [
        "Swift",
        "Bright",
        "Clever",
        "Bold",
        "Cosmic",
        "Digital",
        "Epic",
        "Happy",
        "Mystic",
        "Noble",
        "Quick",
        "Smart",
        "Stellar",
        "Vivid",
        "Wise",
        "Zen",
        "Agile",
        "Brave",
    ];
    const nouns = [
        "Panda",
        "Tiger",
        "Eagle",
        "Wolf",
        "Dragon",
        "Phoenix",
        "Falcon",
        "Lion",
        "Bear",
        "Hawk",
        "Owl",
        "Fox",
        "Dolphin",
        "Shark",
        "Raven",
        "Cobra",
        "Panther",
        "Lynx",
    ];
    const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    const number = Math.floor(Math.random() * 1000);
    return `${adjective}${noun}${number}`;
}

export default function App() {
    const location = useLocation();
    const [selectedMenu, setSelectedMenu] = useState("er-diagram");
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [chatWidthPercent, setChatWidthPercent] = useState(30);
    const [isResizing, setIsResizing] = useState(false);
    const [messages, setMessages] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [sessionId, setSessionId] = useState("");
    const [showConfirmDialog, setShowConfirmDialog] = useState(false);
    const [showSettings, setShowSettings] = useState(false);
    const [backgroundType, setBackgroundType] = useState("dotted");
    const [sessions, setSessions] = useState([]);
    const [showSessionList, setShowSessionList] = useState(false);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);
    const [isLoadingSessions, setIsLoadingSessions] = useState(false);
    const [username, setUsername] = useState("");
    const [showUsernameModal, setShowUsernameModal] = useState(false);
    const [usernameInput, setUsernameInput] = useState("");
    const chatMessagesRef = useRef(null);
    const settingsRef = useRef(null);

    // Check for username in localStorage on mount
    useEffect(() => {
        const storedUsername = localStorage.getItem("app_username");
        if (storedUsername) {
            setUsername(storedUsername);
        } else {
            setUsernameInput(generateRandomUsername());
            setShowUsernameModal(true);
        }
    }, []);

    // Initialize or retrieve session ID from localStorage and load history
    useEffect(() => {
        if (!username) return; // Wait for username to be set

        const storedSessionId = localStorage.getItem("chat_session_id");
        if (storedSessionId) {
            setSessionId(storedSessionId);
            loadChatHistory(storedSessionId);
        } else {
            const newSessionId = generateUUID();
            localStorage.setItem("chat_session_id", newSessionId);
            setSessionId(newSessionId);
        }
    }, [username]);

    // Load chat history for a session
    const loadChatHistory = async (sessionIdToLoad) => {
        setIsLoadingHistory(true);
        try {
            const apiUrl =
                import.meta.env.VITE_API_URL || "http://localhost:8000";
            const response = await fetch(
                `${apiUrl}/chat/history/${sessionIdToLoad}?user_id=${username}`
            );

            if (response.ok) {
                const data = await response.json();
                // Convert backend message format to frontend format
                const loadedMessages = data.messages.map((msg) => ({
                    text: msg.text,
                    sender: msg.role === "user" ? "user" : "ai",
                    timestamp: msg.timestamp
                        ? new Date(msg.timestamp)
                        : new Date(),
                }));
                setMessages(loadedMessages);
            } else if (response.status === 404) {
                // Session not found, start fresh
                setMessages([]);
            } else {
                console.error("Failed to load chat history:", response.status);
            }
        } catch (error) {
            console.error("Error loading chat history:", error);
        } finally {
            setIsLoadingHistory(false);
        }
    };

    // Load all sessions for the user
    const loadSessions = async () => {
        setIsLoadingSessions(true);
        try {
            const apiUrl =
                import.meta.env.VITE_API_URL || "http://localhost:8000";
            const response = await fetch(`${apiUrl}/sessions/${username}`);

            if (response.ok) {
                const data = await response.json();
                setSessions(data.sessions || []);
            } else {
                console.error("Failed to load sessions:", response.status);
            }
        } catch (error) {
            console.error("Error loading sessions:", error);
        } finally {
            setIsLoadingSessions(false);
        }
    };

    // Load sessions when session list is opened
    useEffect(() => {
        if (showSessionList) {
            loadSessions();
        }
    }, [showSessionList]);

    useEffect(() => {
        if (location.pathname === "/") {
            setSelectedMenu("er-diagram");
        } else if (location.pathname === "/workflow") {
            setSelectedMenu("workflow");
        } else if (location.pathname === "/reports") {
            setSelectedMenu("reports");
        }
    }, [location.pathname]);

    // Auto-scroll to bottom when messages change
    useEffect(() => {
        if (chatMessagesRef.current) {
            chatMessagesRef.current.scrollTop =
                chatMessagesRef.current.scrollHeight;
        }
    }, [messages, isLoading]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (
                settingsRef.current &&
                !settingsRef.current.contains(event.target)
            ) {
                setShowSettings(false);
            }
        };

        if (showSettings) {
            document.addEventListener("mousedown", handleClickOutside);
        }

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [showSettings]);

    useEffect(() => {
        const handleMouseMove = (e) => {
            if (isResizing) {
                const windowWidth = window.innerWidth;
                const newWidthPercent =
                    ((windowWidth - e.clientX) / windowWidth) * 100;
                if (newWidthPercent >= 20 && newWidthPercent <= 60) {
                    setChatWidthPercent(newWidthPercent);
                }
            }
        };

        const handleMouseUp = () => {
            setIsResizing(false);
        };

        if (isResizing) {
            document.addEventListener("mousemove", handleMouseMove);
            document.addEventListener("mouseup", handleMouseUp);
            document.body.style.cursor = "ew-resize";
            document.body.style.userSelect = "none";
        }

        return () => {
            document.removeEventListener("mousemove", handleMouseMove);
            document.removeEventListener("mouseup", handleMouseUp);
            document.body.style.cursor = "";
            document.body.style.userSelect = "";
        };
    }, [isResizing]);

    const mainContentWidth = isChatOpen ? 100 - chatWidthPercent : 100;

    const handleNewChat = () => {
        // Show confirmation dialog if there are existing messages
        if (messages.length > 0) {
            setShowConfirmDialog(true);
        } else {
            createNewChat();
        }
    };

    const createNewChat = () => {
        const newSessionId = generateUUID();
        localStorage.setItem("chat_session_id", newSessionId);
        setSessionId(newSessionId);
        setMessages([]);
        setShowConfirmDialog(false);
        setShowSessionList(false);
    };

    const switchToSession = async (newSessionId) => {
        localStorage.setItem("chat_session_id", newSessionId);
        setSessionId(newSessionId);
        setShowSessionList(false);
        await loadChatHistory(newSessionId);
    };

    const deleteSession = async (sessionIdToDelete) => {
        try {
            const apiUrl =
                import.meta.env.VITE_API_URL || "http://localhost:8000";
            const response = await fetch(
                `${apiUrl}/session/${username}/${sessionIdToDelete}`,
                { method: "DELETE" }
            );

            if (response.ok) {
                // If we deleted the current session, create a new one
                if (sessionIdToDelete === sessionId) {
                    createNewChat();
                }
                // Reload sessions list
                await loadSessions();
            } else {
                console.error("Failed to delete session:", response.status);
            }
        } catch (error) {
            console.error("Error deleting session:", error);
        }
    };

    const formatTimestamp = (timestamp) => {
        if (!timestamp) return "";
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return "Just now";
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays < 7) return `${diffDays}d ago`;
        return date.toLocaleDateString();
    };

    const cancelNewChat = () => {
        setShowConfirmDialog(false);
    };

    const handleUsernameSubmit = (e) => {
        e.preventDefault();
        const trimmedUsername = usernameInput.trim();
        if (trimmedUsername) {
            localStorage.setItem("app_username", trimmedUsername);
            setUsername(trimmedUsername);
            setShowUsernameModal(false);
            setUsernameInput("");
        }
    };

    const handleRegenerateUsername = () => {
        setUsernameInput(generateRandomUsername());
    };

    const handleSendMessage = async (message) => {
        // Add user message to chat
        const userMessage = {
            text: message,
            sender: "user",
            timestamp: new Date(),
        };
        setMessages((prev) => [...prev, userMessage]);
        setIsLoading(true);

        try {
            // Send message to API
            const apiUrl =
                import.meta.env.VITE_API_URL || "http://localhost:8000";
            const response = await fetch(`${apiUrl}/chat`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    message: message,
                    user_id: username,
                    session_id: sessionId,
                }),
            });

            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }

            const data = await response.json();

            // Add AI response to chat
            const aiMessage = {
                text: data.response,
                sender: "ai",
                timestamp: new Date(),
            };
            setMessages((prev) => [...prev, aiMessage]);
        } catch (error) {
            console.error("Error sending message:", error);
            // Add error message to chat
            const errorMessage = {
                text: "Sorry, I encountered an error processing your request. Please try again.",
                sender: "ai",
                timestamp: new Date(),
                isError: true,
            };
            setMessages((prev) => [...prev, errorMessage]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="app-container">
            {/* Custom full-screen background based on settings - Only show on ER Diagram page */}
            {selectedMenu === "er-diagram" && (
                <div
                    className={`fullscreen-bg fullscreen-bg-${backgroundType}`}
                />
            )}

            {/* Main Content Area */}
            <div
                className="main-content"
                style={{
                    width: `${mainContentWidth}%`,
                    transition: "width 0.3s ease-out",
                }}
            >
                {/* Top Navigation - Three sections */}
                <div className="top-nav-container">
                    {/* Left: Empty space for layout balance */}
                    <div className="top-nav-left"></div>

                    {/* Center: Floating Navigation Bar with Settings and AI Buttons */}
                    <div 
                        className="top-nav-center"
                        style={{ left: `${mainContentWidth / 2}%` }}
                    >
                        <nav className="floating-nav">
                            <div className="nav-item">
                                <Link
                                    to="/"
                                    className={`nav-btn ${
                                        selectedMenu === "er-diagram" ? "active" : ""
                                    }`}
                                >
                                    <Calendar size={16} />
                                    <span>ER Diagram</span>
                                </Link>
                            </div>
                            <div className="nav-item">
                                <Link
                                    to="/workflow"
                                    className={`nav-btn ${
                                        selectedMenu === "workflow" ? "active" : ""
                                    }`}
                                >
                                    <Workflow size={16} />
                                    <span>Workflow</span>
                                </Link>
                            </div>
                            <div className="nav-item">
                                <Link
                                    to="/reports"
                                    className={`nav-btn ${
                                        selectedMenu === "reports" ? "active" : ""
                                    }`}
                                >
                                    <FileText size={16} />
                                    <span>Reports</span>
                                </Link>
                            </div>
                        </nav>

                        {/* Settings and AI Buttons - Only show on ER Diagram page */}
                        {selectedMenu === "er-diagram" && (
                        <div className="top-nav-right">
                        <div className="nav-settings-container" ref={settingsRef}>
                            <button
                                className="nav-icon-btn"
                                onClick={() => setShowSettings(!showSettings)}
                                aria-label="Settings"
                                title="Settings"
                            >
                                <Settings size={18} />
                            </button>
                            {showSettings && (
                                <div className="settings-dropdown">
                                    <div className="settings-dropdown-header">
                                        Background
                                    </div>
                                    <button
                                        className={`settings-option ${
                                            backgroundType === "none"
                                                ? "active"
                                                : ""
                                        }`}
                                        onClick={() => {
                                            setBackgroundType("none");
                                            setShowSettings(false);
                                        }}
                                    >
                                        No Background
                                    </button>
                                    <button
                                        className={`settings-option ${
                                            backgroundType === "dotted"
                                                ? "active"
                                                : ""
                                        }`}
                                        onClick={() => {
                                            setBackgroundType("dotted");
                                            setShowSettings(false);
                                        }}
                                    >
                                        Dotted
                                    </button>
                                    <button
                                        className={`settings-option ${
                                            backgroundType === "grid"
                                                ? "active"
                                                : ""
                                        }`}
                                        onClick={() => {
                                            setBackgroundType("grid");
                                            setShowSettings(false);
                                        }}
                                    >
                                        Grid
                                    </button>
                                </div>
                            )}
                        </div>
                        <button
                            className="nav-ai-btn"
                            onClick={() => setIsChatOpen(!isChatOpen)}
                            aria-label={
                                isChatOpen
                                    ? "Close AI Assistant"
                                    : "Open AI Assistant"
                            }
                        >
                            <Sparkles size={20} />
                        </button>
                        </div>
                        )}
                    </div>
                </div>

                <Routes>
                    <Route path="/" element={<ERDiagram />} />
                    <Route path="/workflow" element={<WorkflowComponent />} />
                    <Route
                        path="/workflow/inventory-health"
                        element={<InventoryHealthWorkflow />}
                    />
                    <Route
                        path="/workflow/order-anomaly"
                        element={<OrderAnomalyWorkflow />}
                    />
                    <Route
                        path="/workflow/customer-insight"
                        element={<CustomerInsightWorkflow />}
                    />
                    <Route path="/reports" element={<Reports />} />
                </Routes>
            </div>

            {/* Chat Sidebar */}
            {isChatOpen && (
                <div
                    className="chat-sidebar"
                    style={{ width: `${chatWidthPercent}%` }}
                >
                    <div
                        className="chat-resize-handle"
                        onMouseDown={() => setIsResizing(true)}
                    />
                    <div className="chat-header">
                        <div className="chat-header-content">
                            <Sparkles size={20} />
                            <h3>AI Assistant</h3>
                        </div>
                        <div style={{ display: "flex", gap: "4px" }}>
                            <button
                                className="chat-header-btn"
                                onClick={() =>
                                    setShowSessionList(!showSessionList)
                                }
                                aria-label="Session history"
                                title="Session history"
                            >
                                <History size={20} />
                            </button>
                            <button
                                className="chat-header-btn"
                                onClick={handleNewChat}
                                aria-label="New chat"
                                title="New chat"
                            >
                                <Plus size={20} />
                            </button>
                            <button
                                className="chat-header-btn"
                                onClick={() => setIsChatOpen(false)}
                                aria-label="Close chat"
                            >
                                <X size={20} />
                            </button>
                        </div>
                    </div>
                    <div className="chat-body">
                        {showSessionList ? (
                            <div className="session-list">
                                <div className="session-list-header">
                                    <h4>Chat History</h4>
                                    <button
                                        className="session-list-close"
                                        onClick={() =>
                                            setShowSessionList(false)
                                        }
                                        aria-label="Close session list"
                                    >
                                        <ChevronRight size={18} />
                                    </button>
                                </div>
                                <div className="session-search-container">
                                    <div className="session-search-wrapper">
                                        <Search size={18} className="session-search-icon" />
                                        <input
                                            type="text"
                                            placeholder="Search history..."
                                            className="session-search-input"
                                        />
                                    </div>
                                </div>
                                <div className="session-list-content">
                                    {isLoadingSessions ? (
                                        <div className="session-list-loading">
                                            <p>Loading sessions...</p>
                                        </div>
                                    ) : sessions.length === 0 ? (
                                        <div className="session-list-empty">
                                            <MessageSquare
                                                size={32}
                                                style={{ opacity: 0.3 }}
                                            />
                                            <p>No chat history yet</p>
                                        </div>
                                    ) : (
                                        sessions.map((session) => (
                                            <div
                                                key={session.session_id}
                                                className={`session-item ${
                                                    session.session_id ===
                                                    sessionId
                                                        ? "session-item-active"
                                                        : ""
                                                }`}
                                            >
                                                <div
                                                    className="session-item-content"
                                                    onClick={() =>
                                                        switchToSession(
                                                            session.session_id
                                                        )
                                                    }
                                                >
                                                    <div className="session-item-preview">
                                                        {session.last_message_preview ||
                                                            "New conversation"}
                                                    </div>
                                                    <div className="session-item-meta">
                                                        <span>
                                                            {
                                                                session.message_count
                                                            }{" "}
                                                            messages
                                                        </span>
                                                        {session.updated_at && (
                                                            <span>
                                                                {formatTimestamp(
                                                                    session.updated_at
                                                                )}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <button
                                                    className="session-item-delete"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        if (
                                                            window.confirm(
                                                                "Delete this conversation?"
                                                            )
                                                        ) {
                                                            deleteSession(
                                                                session.session_id
                                                            );
                                                        }
                                                    }}
                                                    aria-label="Delete session"
                                                    title="Delete session"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        ) : (
                            <>
                                <div
                                    className="chat-messages"
                                    ref={chatMessagesRef}
                                >
                                    {isLoadingHistory ? (
                                        <div className="chat-placeholder">
                                            <p>Loading conversation...</p>
                                        </div>
                                    ) : messages.length === 0 ? (
                                        <div className="chat-placeholder">
                                            <Sparkles
                                                size={48}
                                                className="chat-placeholder-icon"
                                            />
                                            <p>How can I help you today?</p>
                                        </div>
                                    ) : (
                                        <>
                                            {messages.map((msg, index) => (
                                                <div
                                                    key={index}
                                                    className={`chat-message ${
                                                        msg.sender === "user"
                                                            ? "chat-message-user"
                                                            : "chat-message-ai"
                                                    } ${
                                                        msg.isError
                                                            ? "chat-message-error"
                                                            : ""
                                                    }`}
                                                >
                                                    <MarkdownMessage 
                                                        content={msg.text} 
                                                        isUser={msg.sender === "user"}
                                                    />
                                                    {msg.timestamp && (
                                                        <span className="chat-message-timestamp">
                                                            {formatTimestamp(
                                                                msg.timestamp
                                                            )}
                                                        </span>
                                                    )}
                                                </div>
                                            ))}
                                            {isLoading && (
                                                <div className="chat-message chat-message-ai chat-message-loading">
                                                    <p>Thinking...</p>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>
                            </>
                        )}
                        <ChatInput
                            onSendMessage={handleSendMessage}
                            disabled={isLoading}
                            sessionId={sessionId}
                        />
                    </div>
                </div>
            )}

            {/* Username Modal */}
            {showUsernameModal && (
                <div
                    style={{
                        position: "fixed",
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: "rgba(0, 0, 0, 0.6)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        zIndex: 10001,
                        backdropFilter: "blur(4px)",
                    }}
                >
                    <div
                        style={{
                            backgroundColor: "white",
                            borderRadius: "16px",
                            padding: "32px",
                            maxWidth: "400px",
                            width: "90%",
                            boxShadow:
                                "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
                            animation: "modalSlideIn 0.3s ease-out",
                        }}
                    >
                        <div
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "12px",
                                marginBottom: "20px",
                            }}
                        >
                            <div
                                style={{
                                    width: "48px",
                                    height: "48px",
                                    borderRadius: "50%",
                                    background:
                                        "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    color: "white",
                                }}
                            >
                                <Sparkles size={24} />
                            </div>
                            <h3
                                style={{
                                    margin: 0,
                                    fontSize: "20px",
                                    fontWeight: 600,
                                    color: "#1f2937",
                                }}
                            >
                                Welcome!
                            </h3>
                        </div>
                        <p
                            style={{
                                margin: "0 0 24px 0",
                                color: "#6b7280",
                                fontSize: "14px",
                                lineHeight: "1.5",
                            }}
                        >
                            Please enter your username to get started. This will
                            be used to identify you throughout the application.
                        </p>
                        <form onSubmit={handleUsernameSubmit}>
                            <div
                                style={{
                                    position: "relative",
                                    marginBottom: "20px",
                                }}
                            >
                                <input
                                    type="text"
                                    value={usernameInput}
                                    onChange={(e) =>
                                        setUsernameInput(e.target.value)
                                    }
                                    placeholder="Enter your username"
                                    autoFocus
                                    style={{
                                        width: "100%",
                                        padding: "12px 16px",
                                        paddingRight: "48px",
                                        borderRadius: "8px",
                                        border: "1px solid #e5e7eb",
                                        fontSize: "14px",
                                        outline: "none",
                                        transition: "border-color 0.2s",
                                    }}
                                    onFocus={(e) => {
                                        e.target.style.borderColor = "#667eea";
                                    }}
                                    onBlur={(e) => {
                                        e.target.style.borderColor = "#e5e7eb";
                                    }}
                                />
                                <button
                                    type="button"
                                    onClick={handleRegenerateUsername}
                                    style={{
                                        position: "absolute",
                                        right: "8px",
                                        top: "50%",
                                        transform: "translateY(-50%)",
                                        background: "transparent",
                                        border: "none",
                                        padding: "6px",
                                        cursor: "pointer",
                                        color: "#667eea",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        borderRadius: "6px",
                                        transition: "all 0.2s",
                                    }}
                                    onMouseEnter={(e) => {
                                        e.target.style.background = "#f3f4f6";
                                        e.target.style.transform =
                                            "translateY(-50%) rotate(90deg)";
                                    }}
                                    onMouseLeave={(e) => {
                                        e.target.style.background =
                                            "transparent";
                                        e.target.style.transform =
                                            "translateY(-50%) rotate(0deg)";
                                    }}
                                    title="Generate random username"
                                >
                                    <RefreshCw size={16} />
                                </button>
                            </div>
                            <button
                                type="submit"
                                disabled={!usernameInput.trim()}
                                style={{
                                    width: "100%",
                                    padding: "12px 20px",
                                    borderRadius: "8px",
                                    border: "none",
                                    background:
                                        "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                                    color: "white",
                                    fontSize: "14px",
                                    fontWeight: 500,
                                    cursor: usernameInput.trim()
                                        ? "pointer"
                                        : "not-allowed",
                                    transition: "all 0.2s",
                                    boxShadow:
                                        "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
                                    opacity: usernameInput.trim() ? 1 : 0.6,
                                }}
                                onMouseEnter={(e) => {
                                    if (usernameInput.trim()) {
                                        e.target.style.transform =
                                            "translateY(-1px)";
                                        e.target.style.boxShadow =
                                            "0 6px 8px -1px rgba(0, 0, 0, 0.15)";
                                    }
                                }}
                                onMouseLeave={(e) => {
                                    e.target.style.transform = "translateY(0)";
                                    e.target.style.boxShadow =
                                        "0 4px 6px -1px rgba(0, 0, 0, 0.1)";
                                }}
                            >
                                Continue
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Confirmation Dialog Modal */}
            {showConfirmDialog && (
                <div
                    style={{
                        position: "fixed",
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: "rgba(0, 0, 0, 0.5)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        zIndex: 10000,
                        backdropFilter: "blur(4px)",
                    }}
                >
                    <div
                        style={{
                            backgroundColor: "white",
                            borderRadius: "16px",
                            padding: "24px",
                            maxWidth: "400px",
                            width: "90%",
                            boxShadow:
                                "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
                            animation: "modalSlideIn 0.2s ease-out",
                        }}
                    >
                        <div
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "12px",
                                marginBottom: "16px",
                            }}
                        >
                            <div
                                style={{
                                    width: "40px",
                                    height: "40px",
                                    borderRadius: "50%",
                                    background:
                                        "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    color: "white",
                                }}
                            >
                                <Sparkles size={20} />
                            </div>
                            <h3
                                style={{
                                    margin: 0,
                                    fontSize: "18px",
                                    fontWeight: 600,
                                    color: "#1f2937",
                                }}
                            >
                                Start New Chat?
                            </h3>
                        </div>
                        <p
                            style={{
                                margin: "0 0 24px 0",
                                color: "#6b7280",
                                fontSize: "14px",
                                lineHeight: "1.5",
                            }}
                        >
                            Starting a new chat will clear the current
                            conversation and create a new session. This action
                            cannot be undone.
                        </p>
                        <div
                            style={{
                                display: "flex",
                                gap: "12px",
                                justifyContent: "flex-end",
                            }}
                        >
                            <button
                                onClick={cancelNewChat}
                                style={{
                                    padding: "10px 20px",
                                    borderRadius: "8px",
                                    border: "1px solid #e5e7eb",
                                    background: "white",
                                    color: "#374151",
                                    fontSize: "14px",
                                    fontWeight: 500,
                                    cursor: "pointer",
                                    transition: "all 0.2s",
                                }}
                                onMouseEnter={(e) => {
                                    e.target.style.background = "#f9fafb";
                                }}
                                onMouseLeave={(e) => {
                                    e.target.style.background = "white";
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={createNewChat}
                                style={{
                                    padding: "10px 20px",
                                    borderRadius: "8px",
                                    border: "none",
                                    background:
                                        "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                                    color: "white",
                                    fontSize: "14px",
                                    fontWeight: 500,
                                    cursor: "pointer",
                                    transition: "all 0.2s",
                                    boxShadow:
                                        "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
                                }}
                                onMouseEnter={(e) => {
                                    e.target.style.transform =
                                        "translateY(-1px)";
                                    e.target.style.boxShadow =
                                        "0 6px 8px -1px rgba(0, 0, 0, 0.15)";
                                }}
                                onMouseLeave={(e) => {
                                    e.target.style.transform = "translateY(0)";
                                    e.target.style.boxShadow =
                                        "0 4px 6px -1px rgba(0, 0, 0, 0.1)";
                                }}
                            >
                                Start New Chat
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
