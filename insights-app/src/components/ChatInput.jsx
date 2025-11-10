import { useState, useRef } from 'react';
import { Plus, Send } from 'lucide-react';
import './ChatInput.css';

export default function ChatInput({ onSendMessage, disabled = false, sessionId = '' }) {
    const [message, setMessage] = useState('');
    const textareaRef = useRef(null);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (message.trim() && !disabled) {
            onSendMessage?.(message);
            setMessage('');
            if (textareaRef.current) {
                textareaRef.current.style.height = 'auto';
            }
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit(e);
        }
    };

    const handleTextareaChange = (e) => {
        setMessage(e.target.value);
        // Auto-resize textarea
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 200) + 'px';
        }
    };

    return (
        <div className="chat-input-container">
            <form onSubmit={handleSubmit} className="chat-input-form">
                <div className="chat-input-wrapper">
                    <div className="chat-input-left">
                        <button
                            type="button"
                            className="chat-input-icon-btn"
                            aria-label="Add attachment"
                        >
                            <Plus size={20} />
                        </button>
                    </div>

                    <textarea
                        ref={textareaRef}
                        value={message}
                        onChange={handleTextareaChange}
                        onKeyDown={handleKeyDown}
                        placeholder="Ask AI..."
                        className="chat-input-textarea"
                        rows={1}
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck="false"
                        disabled={disabled}
                    />

                    <div className="chat-input-right">
                        <button
                            type="submit"
                            className="chat-input-send-btn"
                            disabled={!message.trim() || disabled}
                            aria-label="Send message"
                        >
                            <Send size={20} />
                        </button>
                    </div>
                </div>
            </form>
            <div className="chat-input-disclaimer">
                AI can make mistakes. Consider checking important information.
            </div>
            {sessionId && (
                <div className="chat-session-id-display" style={{
                    fontSize: '10px',
                    color: '#ffffff',
                    textAlign: 'center',
                    marginTop: '4px',
                    fontFamily: 'monospace',
                    opacity: 0.7
                }}>
                    Session: {sessionId}
                </div>
            )}
        </div>
    );
}
