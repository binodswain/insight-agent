import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function MarkdownMessage({ content, isUser }) {
    return (
        <div
            className="markdown-message"
            style={{
                color: isUser ? 'white' : '#1f2937',
            }}
        >
            <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                    // Headings
                    h1: ({ node, ...props }) => (
                        <h1 style={{ fontSize: '1.5em', fontWeight: 'bold', marginBottom: '0.5em', marginTop: '0.5em' }} {...props} />
                    ),
                    h2: ({ node, ...props }) => (
                        <h2 style={{ fontSize: '1.3em', fontWeight: 'bold', marginBottom: '0.4em', marginTop: '0.4em' }} {...props} />
                    ),
                    h3: ({ node, ...props }) => (
                        <h3 style={{ fontSize: '1.1em', fontWeight: 'bold', marginBottom: '0.3em', marginTop: '0.3em' }} {...props} />
                    ),
                    // Paragraphs
                    p: ({ node, ...props }) => (
                        <p style={{ marginBottom: '0.75em', marginTop: '0.75em' }} {...props} />
                    ),
                    // Lists
                    ul: ({ node, ...props }) => (
                        <ul style={{ marginLeft: '1.5em', marginBottom: '0.75em', marginTop: '0.75em', listStyleType: 'disc' }} {...props} />
                    ),
                    ol: ({ node, ...props }) => (
                        <ol style={{ marginLeft: '1.5em', marginBottom: '0.75em', marginTop: '0.75em', listStyleType: 'decimal' }} {...props} />
                    ),
                    li: ({ node, ...props }) => (
                        <li style={{ marginBottom: '0.25em' }} {...props} />
                    ),
                    // Code blocks
                    code: ({ node, inline, ...props }) => {
                        if (inline) {
                            return (
                                <code
                                    style={{
                                        background: isUser ? 'rgba(255, 255, 255, 0.2)' : '#f3f4f6',
                                        color: isUser ? 'white' : '#1f2937',
                                        padding: '2px 6px',
                                        borderRadius: '4px',
                                        fontSize: '0.9em',
                                        fontFamily: 'monospace',
                                    }}
                                    {...props}
                                />
                            );
                        }
                        return (
                            <code
                                style={{
                                    display: 'block',
                                    background: isUser ? 'rgba(255, 255, 255, 0.1)' : '#f3f4f6',
                                    color: isUser ? 'white' : '#1f2937',
                                    padding: '12px',
                                    borderRadius: '6px',
                                    fontSize: '0.9em',
                                    fontFamily: 'monospace',
                                    overflowX: 'auto',
                                    marginBottom: '0.75em',
                                    marginTop: '0.75em',
                                }}
                                {...props}
                            />
                        );
                    },
                    pre: ({ node, ...props }) => (
                        <pre style={{ margin: 0 }} {...props} />
                    ),
                    // Blockquotes
                    blockquote: ({ node, ...props }) => (
                        <blockquote
                            style={{
                                borderLeft: `4px solid ${isUser ? 'rgba(255, 255, 255, 0.4)' : '#e5e7eb'}`,
                                paddingLeft: '1em',
                                marginLeft: 0,
                                marginBottom: '0.75em',
                                marginTop: '0.75em',
                                fontStyle: 'italic',
                            }}
                            {...props}
                        />
                    ),
                    // Links
                    a: ({ node, ...props }) => (
                        <a
                            style={{
                                color: isUser ? 'white' : '#3b82f6',
                                textDecoration: 'underline',
                            }}
                            target="_blank"
                            rel="noopener noreferrer"
                            {...props}
                        />
                    ),
                    // Tables
                    table: ({ node, ...props }) => (
                        <div style={{ overflowX: 'auto', marginBottom: '0.75em', marginTop: '0.75em' }}>
                            <table
                                style={{
                                    borderCollapse: 'collapse',
                                    width: '100%',
                                    fontSize: '0.9em',
                                }}
                                {...props}
                            />
                        </div>
                    ),
                    thead: ({ node, ...props }) => (
                        <thead
                            style={{
                                background: isUser ? 'rgba(255, 255, 255, 0.1)' : '#f9fafb',
                            }}
                            {...props}
                        />
                    ),
                    th: ({ node, ...props }) => (
                        <th
                            style={{
                                border: `1px solid ${isUser ? 'rgba(255, 255, 255, 0.3)' : '#e5e7eb'}`,
                                padding: '8px',
                                textAlign: 'left',
                                fontWeight: 'bold',
                            }}
                            {...props}
                        />
                    ),
                    td: ({ node, ...props }) => (
                        <td
                            style={{
                                border: `1px solid ${isUser ? 'rgba(255, 255, 255, 0.3)' : '#e5e7eb'}`,
                                padding: '8px',
                            }}
                            {...props}
                        />
                    ),
                    // Horizontal rule
                    hr: ({ node, ...props }) => (
                        <hr
                            style={{
                                border: 'none',
                                borderTop: `1px solid ${isUser ? 'rgba(255, 255, 255, 0.3)' : '#e5e7eb'}`,
                                marginBottom: '0.75em',
                                marginTop: '0.75em',
                            }}
                            {...props}
                        />
                    ),
                    // Strong/Bold
                    strong: ({ node, ...props }) => (
                        <strong style={{ fontWeight: 'bold' }} {...props} />
                    ),
                    // Emphasis/Italic
                    em: ({ node, ...props }) => (
                        <em style={{ fontStyle: 'italic' }} {...props} />
                    ),
                }}
            >
                {content}
            </ReactMarkdown>
        </div>
    );
}
