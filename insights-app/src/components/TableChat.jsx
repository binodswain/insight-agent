import { useState, useRef, useEffect } from "react";
import {
    Send,
    X,
    MessageSquare,
    Database,
    BarChart3,
    Code,
} from "lucide-react";
import { useTableSchema } from "../hooks/useTableSchema";
import MarkdownMessage from "./MarkdownMessage";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

export default function TableChat({ table, position, onClose }) {
    const [message, setMessage] = useState("");
    const [messages, setMessages] = useState([]);
    const [showSamplePrompts, setShowSamplePrompts] = useState(false);
    const [hasUserSentMessage, setHasUserSentMessage] = useState(false);
    const [userId, setUserId] = useState("table_user");
    const [sessionId, setSessionId] = useState(null);
    const [isResponding, setIsResponding] = useState(false);
    const [isHistoryLoading, setIsHistoryLoading] = useState(false);
    const [historyLoaded, setHistoryLoaded] = useState(false);
    const messagesEndRef = useRef(null);
    const isMountedRef = useRef(true);

    // Use TanStack Query to fetch and cache schema data
    const {
        data: schemaData,
        isLoading,
        isError,
    } = useTableSchema(table?.data?.label);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isResponding]);

    useEffect(() => {
        if (!table?.data?.label) return;

        // Reset state whenever a new table is selected
        setMessages([]);
        setMessage("");
        setShowSamplePrompts(false);
        setHasUserSentMessage(false);
        setHistoryLoaded(false);

        let storedUserId = "table_user";
        if (typeof window !== "undefined") {
            const stored = window.localStorage.getItem("app_username");
            if (stored) {
                storedUserId = stored;
            }
        }
        setUserId(storedUserId);

        // Create session ID in format: tablename-username
        const tableName = table.data.label.toLowerCase().replace(/\s+/g, "_");
        const newSessionId = `${tableName}-${storedUserId}`;
        setSessionId(newSessionId);
    }, [table?.data?.label]);

    useEffect(() => {
        if (!sessionId || !userId || !table?.data?.label) return;

        let cancelled = false;

        const ensureSessionAndLoadHistory = async () => {
            setIsHistoryLoading(true);
            try {
                // Load history - backend will create session if it doesn't exist
                const historyResponse = await fetch(
                    `${API_BASE}/chat/history/${sessionId}?user_id=${encodeURIComponent(
                        userId
                    )}`
                );

                if (cancelled) return;

                if (historyResponse.ok) {
                    const data = await historyResponse.json();
                    const loadedMessages = (data.messages || []).map((msg) => ({
                        type: msg.role === "user" ? "user" : "assistant",
                        text: msg.text,
                        timestamp: msg.timestamp,
                    }));

                    setMessages(loadedMessages);
                    setHasUserSentMessage(
                        loadedMessages.some((msg) => msg.type === "user")
                    );
                } else {
                    console.error(
                        "Failed to load table chat history:",
                        historyResponse.status
                    );
                    setMessages([]);
                    setHasUserSentMessage(false);
                }
            } catch (error) {
                if (!cancelled) {
                    console.error("Error loading table chat history:", error);
                    setMessages([]);
                    setHasUserSentMessage(false);
                }
            } finally {
                if (!cancelled) {
                    setIsHistoryLoading(false);
                    setHistoryLoaded(true);
                }
            }
        };

        ensureSessionAndLoadHistory();

        return () => {
            cancelled = true;
        };
    }, [sessionId, userId, table?.data?.label]);

    useEffect(() => {
        if (!historyLoaded || !table?.data?.label) return;

        setMessages((prev) => {
            if (prev.length > 0) {
                return prev;
            }

            if (isLoading) {
                return [
                    {
                        type: "assistant",
                        text: `Hi! I'm here to help you with the "${table.data.label}" table. Let me fetch some suggestions for you...`,
                        suggestions: [],
                        showSuggestions: false,
                    },
                ];
            }

            if (isError) {
                return [
                    {
                        type: "assistant",
                        text: `Hi! I'm here to help you with the "${table.data.label}" table.`,
                        suggestions: [
                            "Show me the schema details",
                            "What are the primary keys?",
                            "Count total records",
                            "Show me average values",
                            "Write a SQL query",
                        ],
                        showSuggestions: true,
                    },
                ];
            }

            if (schemaData) {
                return [
                    {
                        type: "assistant",
                        text: `Hi! I'm here to help you with the "${table.data.label}" table.`,
                        suggestions: schemaData.suggestions,
                        showSuggestions: true,
                    },
                ];
            }

            return prev;
        });
    }, [historyLoaded, isLoading, isError, schemaData, table?.data?.label]);

    const sendChatMessage = async (rawText) => {
        const trimmed = rawText.trim();
        if (!trimmed || !sessionId || !userId) {
            return;
        }

        const isFirstUserMessage = !hasUserSentMessage;

        setMessages((prev) => {
            const updated = isFirstUserMessage
                ? prev.map((msg, idx) =>
                      idx === 0 ? { ...msg, showSuggestions: false } : msg
                  )
                : prev;
            return [
                ...updated,
                {
                    type: "user",
                    text: trimmed,
                },
            ];
        });

        setHasUserSentMessage(true);
        setMessage("");
        setShowSamplePrompts(false);

        try {
            setIsResponding(true);
            const response = await fetch(`${API_BASE}/chat`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    message: trimmed,
                    user_id: userId,
                    session_id: sessionId,
                }),
            });

            if (!isMountedRef.current) {
                return;
            }

            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }

            const data = await response.json();

            if (!isMountedRef.current) {
                return;
            }

            setMessages((prev) => [
                ...prev,
                {
                    type: "assistant",
                    text: data.response,
                },
            ]);
        } catch (error) {
            if (!isMountedRef.current) {
                return;
            }

            console.error("Error sending table chat message:", error);
            setMessages((prev) => [
                ...prev,
                {
                    type: "assistant",
                    text: "Sorry, I ran into an issue processing that request. Please try again in a moment.",
                    isError: true,
                },
            ]);
        } finally {
            if (isMountedRef.current) {
                setIsResponding(false);
            }
        }
    };

    const handleSend = () => {
        if (isResponding) return;
        sendChatMessage(message);
    };

    const handleSuggestionClick = (suggestion) => {
        if (isResponding) return;
        sendChatMessage(suggestion);
    };

    const handleKeyPress = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            if (!isResponding) {
                handleSend();
            }
        }
    };

    if (!table) return null;

    return (
        <div
            className="table-chat-overlay"
            style={{
                position: "fixed",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 9999,
                pointerEvents: "none",
            }}
        >
            <div
                className="table-chat-window"
                style={{
                    position: "absolute",
                    left: `${position.x}px`,
                    top: `${position.y}px`,
                    width: "380px",
                    maxHeight: "600px",
                    pointerEvents: "auto",
                    background: "white",
                    borderRadius: "12px",
                    boxShadow:
                        "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
                    border: "1px solid #e5e7eb",
                    display: "flex",
                    flexDirection: "column",
                    overflow: "hidden",
                    animation: "chatSlideIn 0.2s ease-out",
                }}
            >
                {/* Header */}
                <div
                    className="chat-header"
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "16px",
                        borderBottom: "1px solid #e5e7eb",
                        background:
                            "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                        color: "white",
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "10px",
                        }}
                    >
                        <MessageSquare size={20} />
                        <div>
                            <div style={{ fontWeight: 600, fontSize: "14px" }}>
                                SQL Agent
                            </div>
                            <div style={{ fontSize: "12px", opacity: 0.9 }}>
                                Ask about schema, data, or queries
                            </div>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        style={{
                            background: "none",
                            border: "none",
                            color: "white",
                            cursor: "pointer",
                            padding: "4px",
                            borderRadius: "4px",
                            transition: "background 0.2s",
                        }}
                        onMouseEnter={(e) =>
                            (e.target.style.background =
                                "rgba(255,255,255,0.1)")
                        }
                        onMouseLeave={(e) =>
                            (e.target.style.background = "none")
                        }
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Messages */}
                <div
                    className="chat-messages"
                    style={{
                        flex: 1,
                        overflowY: "auto",
                        padding: "16px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                        maxHeight: "400px",
                        background: "#f9fafb",
                    }}
                >
                    {messages.map((msg, idx) => (
                        <div
                            key={idx}
                            className={`message ${msg.type}`}
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: "8px",
                                alignItems:
                                    msg.type === "user"
                                        ? "flex-end"
                                        : "flex-start",
                            }}
                        >
                            <div
                                style={{
                                    background:
                                        msg.type === "user"
                                            ? "#3b82f6"
                                            : "white",
                                    padding: "12px 16px",
                                    borderRadius:
                                        msg.type === "user"
                                            ? "18px 18px 4px 18px"
                                            : "18px 18px 18px 4px",
                                    maxWidth: "85%",
                                    fontSize: "14px",
                                    lineHeight: "1.5",
                                    boxShadow: "0 1px 2px rgba(0, 0, 0, 0.05)",
                                    wordWrap: "break-word",
                                    overflowWrap: "break-word",
                                }}
                            >
                                <MarkdownMessage
                                    content={msg.text}
                                    isUser={msg.type === "user"}
                                />
                            </div>
                            {isLoading && idx === messages.length - 1 && (
                                <div
                                    style={{
                                        display: "flex",
                                        gap: "4px",
                                        padding: "8px",
                                        alignItems: "center",
                                        color: "#6b7280",
                                        fontSize: "12px",
                                    }}
                                >
                                    <div className="loading-dots">
                                        <span>.</span>
                                        <span>.</span>
                                        <span>.</span>
                                    </div>
                                    Loading suggestions...
                                </div>
                            )}
                            {msg.suggestions &&
                                msg.suggestions.length > 0 &&
                                msg.showSuggestions && (
                                    <div
                                        style={{
                                            display: "flex",
                                            flexWrap: "wrap",
                                            gap: "8px",
                                            marginTop: "4px",
                                        }}
                                    >
                                        {msg.suggestions.map(
                                            (suggestion, sIdx) => (
                                                <button
                                                    key={sIdx}
                                                    onClick={() =>
                                                        handleSuggestionClick(
                                                            suggestion
                                                        )
                                                    }
                                                    disabled={isResponding}
                                                    style={{
                                                        background: "white",
                                                        border: "1px solid #e5e7eb",
                                                        padding: "6px 12px",
                                                        borderRadius: "20px",
                                                        fontSize: "12px",
                                                        cursor: isResponding
                                                            ? "not-allowed"
                                                            : "pointer",
                                                        opacity: isResponding
                                                            ? 0.6
                                                            : 1,
                                                        transition: "all 0.2s",
                                                        display: "flex",
                                                        alignItems: "center",
                                                        gap: "6px",
                                                        pointerEvents:
                                                            isResponding
                                                                ? "none"
                                                                : "auto",
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.target.style.background =
                                                            "#f3f4f6";
                                                        e.target.style.borderColor =
                                                            "#d1d5db";
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.target.style.background =
                                                            "white";
                                                        e.target.style.borderColor =
                                                            "#e5e7eb";
                                                    }}
                                                >
                                                    {suggestion.includes(
                                                        "schema"
                                                    ) && <Database size={12} />}
                                                    {suggestion.includes(
                                                        "Count"
                                                    ) ||
                                                    suggestion.includes(
                                                        "average"
                                                    ) ? (
                                                        <BarChart3 size={12} />
                                                    ) : null}
                                                    {suggestion.includes(
                                                        "SQL"
                                                    ) ||
                                                    suggestion.includes(
                                                        "query"
                                                    ) ? (
                                                        <Code size={12} />
                                                    ) : null}
                                                    {suggestion}
                                                </button>
                                            )
                                        )}
                                    </div>
                                )}
                        </div>
                    ))}
                    {isResponding && (
                        <div
                            className="message assistant"
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: "8px",
                                alignItems: "flex-start",
                            }}
                        >
                            <div
                                style={{
                                    background: "white",
                                    padding: "12px 16px",
                                    borderRadius: "18px 18px 18px 4px",
                                    maxWidth: "85%",
                                    fontSize: "14px",
                                    lineHeight: "1.5",
                                    boxShadow: "0 1px 2px rgba(0, 0, 0, 0.05)",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    color: "#6b7280",
                                }}
                            >
                                <div className="loading-dots">
                                    <span>.</span>
                                    <span>.</span>
                                    <span>.</span>
                                </div>
                                Thinking...
                            </div>
                        </div>
                    )}
                    {isHistoryLoading &&
                        messages.length === 0 &&
                        !isResponding && (
                            <div
                                className="message assistant"
                                style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "8px",
                                    alignItems: "flex-start",
                                }}
                            >
                                <div
                                    style={{
                                        background: "white",
                                        padding: "12px 16px",
                                        borderRadius: "18px 18px 18px 4px",
                                        maxWidth: "85%",
                                        fontSize: "14px",
                                        lineHeight: "1.5",
                                        boxShadow:
                                            "0 1px 2px rgba(0, 0, 0, 0.05)",
                                        color: "#6b7280",
                                    }}
                                >
                                    Loading conversation...
                                </div>
                            </div>
                        )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <div
                    className="chat-input"
                    style={{
                        borderTop: "1px solid #e5e7eb",
                        background: "white",
                    }}
                >
                    {/* Sample Prompts Button - Always Visible */}
                    {schemaData &&
                        schemaData.suggestions &&
                        schemaData.suggestions.length > 0 &&
                        hasUserSentMessage && (
                            <div
                                style={{
                                    padding: "12px 16px 0 16px",
                                    borderBottom: showSamplePrompts
                                        ? "1px solid #e5e7eb"
                                        : "none",
                                }}
                            >
                                <button
                                    onClick={() =>
                                        setShowSamplePrompts(!showSamplePrompts)
                                    }
                                    style={{
                                        background:
                                            "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                                        border: "none",
                                        padding: "8px 16px",
                                        borderRadius: "8px",
                                        fontSize: "13px",
                                        fontWeight: "500",
                                        cursor: "pointer",
                                        transition: "all 0.2s",
                                        color: "white",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "8px",
                                        boxShadow:
                                            "0 2px 4px rgba(0, 0, 0, 0.1)",
                                        width: "100%",
                                        justifyContent: "center",
                                    }}
                                    onMouseEnter={(e) => {
                                        e.target.style.transform =
                                            "translateY(-1px)";
                                        e.target.style.boxShadow =
                                            "0 4px 8px rgba(0, 0, 0, 0.15)";
                                    }}
                                    onMouseLeave={(e) => {
                                        e.target.style.transform =
                                            "translateY(0)";
                                        e.target.style.boxShadow =
                                            "0 2px 4px rgba(0, 0, 0, 0.1)";
                                    }}
                                >
                                    <MessageSquare size={14} />
                                    Sample Prompts
                                    <span
                                        style={{
                                            fontSize: "10px",
                                            transform: showSamplePrompts
                                                ? "rotate(180deg)"
                                                : "rotate(0deg)",
                                            transition: "transform 0.2s",
                                        }}
                                    >
                                        ▼
                                    </span>
                                </button>
                                {showSamplePrompts && (
                                    <div
                                        style={{
                                            display: "flex",
                                            flexWrap: "wrap",
                                            gap: "8px",
                                            marginTop: "12px",
                                            padding: "12px",
                                            background: "#f9fafb",
                                            borderRadius: "8px",
                                            border: "1px solid #e5e7eb",
                                            maxHeight: "200px",
                                            overflowY: "auto",
                                        }}
                                    >
                                        {schemaData.suggestions.map(
                                            (suggestion, sIdx) => (
                                                <button
                                                    key={sIdx}
                                                    onClick={() => {
                                                        handleSuggestionClick(
                                                            suggestion
                                                        );
                                                        setShowSamplePrompts(
                                                            false
                                                        );
                                                    }}
                                                    disabled={isResponding}
                                                    style={{
                                                        background: "white",
                                                        border: "1px solid #e5e7eb",
                                                        padding: "6px 12px",
                                                        borderRadius: "20px",
                                                        fontSize: "12px",
                                                        cursor: isResponding
                                                            ? "not-allowed"
                                                            : "pointer",
                                                        opacity: isResponding
                                                            ? 0.6
                                                            : 1,
                                                        transition: "all 0.2s",
                                                        display: "flex",
                                                        alignItems: "center",
                                                        gap: "6px",
                                                        pointerEvents:
                                                            isResponding
                                                                ? "none"
                                                                : "auto",
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.target.style.background =
                                                            "#f3f4f6";
                                                        e.target.style.borderColor =
                                                            "#d1d5db";
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.target.style.background =
                                                            "white";
                                                        e.target.style.borderColor =
                                                            "#e5e7eb";
                                                    }}
                                                >
                                                    {suggestion.includes(
                                                        "schema"
                                                    ) && <Database size={12} />}
                                                    {suggestion.includes(
                                                        "Count"
                                                    ) ||
                                                    suggestion.includes(
                                                        "average"
                                                    ) ? (
                                                        <BarChart3 size={12} />
                                                    ) : null}
                                                    {suggestion.includes(
                                                        "SQL"
                                                    ) ||
                                                    suggestion.includes(
                                                        "query"
                                                    ) ? (
                                                        <Code size={12} />
                                                    ) : null}
                                                    {suggestion}
                                                </button>
                                            )
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                    <div style={{ padding: "16px" }}>
                        <div
                            style={{
                                display: "flex",
                                gap: "8px",
                                alignItems: "flex-end",
                            }}
                        >
                            <textarea
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                onKeyPress={handleKeyPress}
                                placeholder="Ask about the table..."
                                style={{
                                    flex: 1,
                                    border: "1px solid #e5e7eb",
                                    borderRadius: "8px",
                                    padding: "10px 12px",
                                    fontSize: "14px",
                                    resize: "none",
                                    minHeight: "40px",
                                    maxHeight: "120px",
                                    fontFamily: "inherit",
                                    outline: "none",
                                    transition: "border-color 0.2s",
                                }}
                                onFocus={(e) =>
                                    (e.target.style.borderColor = "#3b82f6")
                                }
                                onBlur={(e) =>
                                    (e.target.style.borderColor = "#e5e7eb")
                                }
                            />
                            <button
                                onClick={handleSend}
                                disabled={!message.trim() || isResponding}
                                style={{
                                    background: message.trim()
                                        ? isResponding
                                            ? "#93c5fd"
                                            : "#3b82f6"
                                        : "#e5e7eb",
                                    border: "none",
                                    borderRadius: "8px",
                                    padding: "10px",
                                    cursor:
                                        message.trim() && !isResponding
                                            ? "pointer"
                                            : "not-allowed",
                                    transition: "all 0.2s",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                }}
                            >
                                <Send
                                    size={18}
                                    color={
                                        message.trim() && !isResponding
                                            ? "white"
                                            : "#9ca3af"
                                    }
                                />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <style jsx>{`
                @keyframes chatSlideIn {
                    from {
                        opacity: 0;
                        transform: translateX(-20px);
                    }
                    to {
                        opacity: 1;
                        transform: translateX(0);
                    }
                }

                @keyframes dotPulse {
                    0%,
                    20% {
                        opacity: 0;
                    }
                    50% {
                        opacity: 1;
                    }
                    100% {
                        opacity: 0;
                    }
                }

                .loading-dots span {
                    animation: dotPulse 1.4s infinite;
                }

                .loading-dots span:nth-child(2) {
                    animation-delay: 0.2s;
                }

                .loading-dots span:nth-child(3) {
                    animation-delay: 0.4s;
                }

                .chat-messages::-webkit-scrollbar {
                    width: 6px;
                }

                .chat-messages::-webkit-scrollbar-track {
                    background: transparent;
                }

                .chat-messages::-webkit-scrollbar-thumb {
                    background: #d1d5db;
                    border-radius: 3px;
                }

                .chat-messages::-webkit-scrollbar-thumb:hover {
                    background: #9ca3af;
                }
            `}</style>
        </div>
    );
}
