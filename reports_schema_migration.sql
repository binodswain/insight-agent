-- Reports Feature Database Schema Migration
-- Created: November 9, 2025
-- Description: Creates tables for persistent report storage with charts and edges

-- ============================================================================
-- TABLE: reports
-- ============================================================================
-- Main reports table storing report metadata
CREATE TABLE IF NOT EXISTS reports (
    id SERIAL PRIMARY KEY,
    report_id VARCHAR(255) UNIQUE NOT NULL,
    user_id VARCHAR(255) NOT NULL,
    session_id VARCHAR(255),  -- Optional, for session tracking
    name VARCHAR(500) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_deleted BOOLEAN DEFAULT FALSE
);

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_reports_user_id ON reports(user_id);
CREATE INDEX IF NOT EXISTS idx_reports_session_id ON reports(session_id);
CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_is_deleted ON reports(is_deleted);

COMMENT ON TABLE reports IS 'Stores report metadata and configuration';
COMMENT ON COLUMN reports.report_id IS 'Unique identifier for the report';
COMMENT ON COLUMN reports.user_id IS 'User who created the report';
COMMENT ON COLUMN reports.session_id IS 'Session ID for tracking (optional)';
COMMENT ON COLUMN reports.name IS 'User-defined report name';
COMMENT ON COLUMN reports.description IS 'Optional report description';
COMMENT ON COLUMN reports.is_deleted IS 'Soft delete flag';

-- ============================================================================
-- TABLE: report_charts
-- ============================================================================
-- Stores individual chart configurations within reports
CREATE TABLE IF NOT EXISTS report_charts (
    id SERIAL PRIMARY KEY,
    chart_id VARCHAR(255) UNIQUE NOT NULL,
    report_id VARCHAR(255) NOT NULL,
    node_id VARCHAR(255) NOT NULL,  -- React Flow node ID
    
    -- Chart Configuration
    name VARCHAR(500) NOT NULL,
    chart_type VARCHAR(50) NOT NULL,  -- bar, line, pie, area
    x_axis VARCHAR(255),
    y_axis VARCHAR(255),
    
    -- Queries
    natural_language_query TEXT,  -- Original user query (e.g., "Show top 10 products")
    sql_query TEXT NOT NULL,      -- Generated SQL query
    
    -- Layout Properties (React Flow)
    position_x FLOAT NOT NULL DEFAULT 0,
    position_y FLOAT NOT NULL DEFAULT 0,
    width FLOAT,                   -- Node width (may be null until rendered)
    height FLOAT,                  -- Node height (may be null until rendered)
    style JSONB,                   -- Custom styling as JSON object
    
    -- Data (cached for quick loading, can be regenerated)
    chart_data JSONB,              -- Array of data rows
    columns JSONB,                 -- Array of column names
    
    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_deleted BOOLEAN DEFAULT FALSE,
    
    -- Foreign Key with CASCADE delete (when report is deleted, charts are deleted)
    FOREIGN KEY (report_id) REFERENCES reports(report_id) ON DELETE CASCADE
);

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_charts_report_id ON report_charts(report_id);
CREATE INDEX IF NOT EXISTS idx_charts_node_id ON report_charts(node_id);
CREATE INDEX IF NOT EXISTS idx_charts_created_at ON report_charts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_charts_is_deleted ON report_charts(is_deleted);
CREATE INDEX IF NOT EXISTS idx_charts_chart_type ON report_charts(chart_type);

COMMENT ON TABLE report_charts IS 'Stores chart configurations and data for reports';
COMMENT ON COLUMN report_charts.chart_id IS 'Unique identifier for the chart (report_id + node_id)';
COMMENT ON COLUMN report_charts.report_id IS 'Foreign key to parent report';
COMMENT ON COLUMN report_charts.node_id IS 'React Flow node ID for positioning';
COMMENT ON COLUMN report_charts.chart_type IS 'Type of chart: bar, line, pie, area';
COMMENT ON COLUMN report_charts.natural_language_query IS 'Original natural language query from user';
COMMENT ON COLUMN report_charts.sql_query IS 'Generated SQL query executed by agent';
COMMENT ON COLUMN report_charts.position_x IS 'X coordinate in React Flow canvas';
COMMENT ON COLUMN report_charts.position_y IS 'Y coordinate in React Flow canvas';
COMMENT ON COLUMN report_charts.chart_data IS 'Cached result data for quick loading';

-- ============================================================================
-- TABLE: report_edges
-- ============================================================================
-- Stores connections between nodes in React Flow (for future use)
CREATE TABLE IF NOT EXISTS report_edges (
    id SERIAL PRIMARY KEY,
    report_id VARCHAR(255) NOT NULL,
    edge_id VARCHAR(255) NOT NULL,
    source_node_id VARCHAR(255) NOT NULL,
    target_node_id VARCHAR(255) NOT NULL,
    edge_type VARCHAR(50),         -- straight, smoothstep, step, default
    animated BOOLEAN DEFAULT FALSE,
    style JSONB,                   -- Edge styling as JSON object
    label VARCHAR(255),
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Foreign Key with CASCADE delete
    FOREIGN KEY (report_id) REFERENCES reports(report_id) ON DELETE CASCADE,
    
    -- Unique constraint: one edge per report with this edge_id
    UNIQUE(report_id, edge_id)
);

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_edges_report_id ON report_edges(report_id);
CREATE INDEX IF NOT EXISTS idx_edges_source ON report_edges(source_node_id);
CREATE INDEX IF NOT EXISTS idx_edges_target ON report_edges(target_node_id);

COMMENT ON TABLE report_edges IS 'Stores React Flow edges (connections between nodes)';
COMMENT ON COLUMN report_edges.report_id IS 'Foreign key to parent report';
COMMENT ON COLUMN report_edges.edge_id IS 'React Flow edge ID';
COMMENT ON COLUMN report_edges.source_node_id IS 'Source node ID';
COMMENT ON COLUMN report_edges.target_node_id IS 'Target node ID';
COMMENT ON COLUMN report_edges.edge_type IS 'React Flow edge type';

-- ============================================================================
-- FUNCTIONS AND TRIGGERS
-- ============================================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for reports table
DROP TRIGGER IF EXISTS update_reports_updated_at ON reports;
CREATE TRIGGER update_reports_updated_at
    BEFORE UPDATE ON reports
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Trigger for report_charts table
DROP TRIGGER IF EXISTS update_charts_updated_at ON report_charts;
CREATE TRIGGER update_charts_updated_at
    BEFORE UPDATE ON report_charts
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- SAMPLE QUERIES (for testing)
-- ============================================================================

-- List all reports for a user
-- SELECT r.*, COUNT(c.id) as chart_count 
-- FROM reports r 
-- LEFT JOIN report_charts c ON r.report_id = c.report_id AND c.is_deleted = FALSE
-- WHERE r.user_id = 'user123' AND r.is_deleted = FALSE
-- GROUP BY r.id
-- ORDER BY r.updated_at DESC;

-- Get full report with charts
-- SELECT 
--     r.*,
--     json_agg(json_build_object(
--         'chart_id', c.chart_id,
--         'node_id', c.node_id,
--         'name', c.name,
--         'chart_type', c.chart_type,
--         'position_x', c.position_x,
--         'position_y', c.position_y,
--         'query', c.sql_query
--     )) as charts
-- FROM reports r
-- LEFT JOIN report_charts c ON r.report_id = c.report_id AND c.is_deleted = FALSE
-- WHERE r.report_id = 'report_1'
-- GROUP BY r.id;

-- ============================================================================
-- ROLLBACK (if needed)
-- ============================================================================
-- To drop all tables created by this migration:
-- DROP TABLE IF EXISTS report_edges CASCADE;
-- DROP TABLE IF EXISTS report_charts CASCADE;
-- DROP TABLE IF EXISTS reports CASCADE;
-- DROP FUNCTION IF EXISTS update_updated_at_column CASCADE;

-- ============================================================================
-- NOTES
-- ============================================================================
-- 1. This schema supports the React Flow-based reports feature
-- 2. Charts are stored with their layout information (position, size)
-- 3. Both natural language and SQL queries are stored for each chart
-- 4. Soft deletes are used (is_deleted flag) to preserve data
-- 5. CASCADE deletes ensure data integrity when reports are deleted
-- 6. JSONB fields allow flexible storage of chart data and styling
-- 7. Indexes are created for efficient querying by user, report, and date
