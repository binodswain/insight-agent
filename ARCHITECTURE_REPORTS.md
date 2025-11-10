# Reports Architecture

## Overview

The Reports feature provides a visual, drag-and-drop interface for building custom analytics dashboards. Users can create chart nodes, write natural language queries, and arrange visualizations using React Flow.

---

## Architecture Components

### System Architecture

```mermaid
graph TB
    subgraph Frontend["Frontend Layer"]
        ReportsUI["Reports Component<br/>(Reports.jsx)"]
        ReactFlowCanvas["React Flow Canvas"]
        ChartNodes["Chart Nodes<br/>(ChartNode.jsx)"]
        Toolbar["Toolbar<br/>(Add/Save/Load/Execute)"]
    end
    
    subgraph API["API Layer - FastAPI"]
        ValidateEndpoint["/reporting/validate<br/>POST"]
        ExecuteEndpoint["/reporting/execute<br/>POST"]
        SaveEndpoint["/reports/save<br/>POST"]
        ListEndpoint["/reports/list<br/>GET"]
        GetEndpoint["/reports/{id}<br/>GET"]
        ExecuteReportEndpoint["/reports/{id}/execute<br/>GET"]
        DeleteEndpoint["/reports/{id}<br/>DELETE"]
    end
    
    subgraph AgentLayer["Agent Layer"]
        ReportingAgent["Reporting Agent<br/>gemini-2.5-pro<br/>SQL Generation"]
    end
    
    subgraph SessionLayer["Session Layer"]
        SessionService["Session Service"]
        SavedReports["saved_reports<br/>(session.state)"]
        SavedCharts["saved_charts<br/>(session.state)"]
    end
    
    subgraph Tools["Tools & Data"]
        EcommerceTools["ecommerce-toolset"]
        PostgreSQL[("PostgreSQL<br/>Database")]
    end
    
    ReportsUI --> ReactFlowCanvas
    ReactFlowCanvas --> ChartNodes
    ReportsUI --> Toolbar
    
    ChartNodes -->|Query Validation| ValidateEndpoint
    ChartNodes -->|Query Execution| ExecuteEndpoint
    Toolbar -->|Save Report| SaveEndpoint
    Toolbar -->|List Reports| ListEndpoint
    Toolbar -->|Load Report| GetEndpoint
    Toolbar -->|Execute All| ExecuteReportEndpoint
    Toolbar -->|Delete Report| DeleteEndpoint
    
    ValidateEndpoint --> ReportingAgent
    ExecuteEndpoint --> ReportingAgent
    
    ReportingAgent --> EcommerceTools
    EcommerceTools --> PostgreSQL
    
    SaveEndpoint --> SessionService
    ListEndpoint --> SessionService
    GetEndpoint --> SessionService
    ExecuteReportEndpoint --> SessionService
    DeleteEndpoint --> SessionService
    
    SessionService --> SavedReports
    SessionService --> SavedCharts
    
    style Frontend fill:#e1f5ff
    style API fill:#fff4e1
    style AgentLayer fill:#ffe1f5
    style SessionLayer fill:#e1ffe1
    style Tools fill:#f5e1ff
```

---

## Frontend Architecture

```mermaid
graph TB
    subgraph ReportsComponent["Reports Component (Reports.jsx)"]
        Toolbar["Toolbar"]
        Canvas["React Flow Canvas"]
        Modals["Modals<br/>(Confirm/Input/Select)"]
        Toast["Toast Notifications"]
    end
    
    subgraph ToolbarActions["Toolbar Actions"]
        AddChart["Add Chart<br/>Create new node"]
        Save["Save Report<br/>Persist to session"]
        Load["Load Report<br/>Restore from session"]
        Execute["Execute Report<br/>Run all charts (SSE)"]
        Export["Export JSON<br/>Download report"]
        Clear["Clear All<br/>Reset canvas"]
    end
    
    subgraph ChartNodeComponent["Chart Node (ChartNode.jsx)"]
        QueryInput["Natural Language<br/>Query Input"]
        ChartConfig["Chart Configuration"]
        ExecuteBtn["Execute Button"]
        ChartViz["Chart Visualization<br/>(Recharts)"]
        DeleteBtn["Delete Button"]
    end
    
    subgraph ChartConfig["Chart Configuration"]
        ChartType["Chart Type<br/>(Bar/Line/Pie)"]
        XAxis["X-Axis Selector"]
        YAxis["Y-Axis Selector"]
    end
    
    subgraph Visualization["Recharts Visualization"]
        BarChart["Bar Chart"]
        LineChart["Line Chart"]
        PieChart["Pie Chart"]
    end
    
    Toolbar --> AddChart
    Toolbar --> Save
    Toolbar --> Load
    Toolbar --> Execute
    Toolbar --> Export
    Toolbar --> Clear
    
    Canvas --> ChartNodeComponent
    
    QueryInput --> ExecuteBtn
    ChartConfig --> ChartType
    ChartConfig --> XAxis
    ChartConfig --> YAxis
    ExecuteBtn --> ChartViz
    
    ChartViz --> BarChart
    ChartViz --> LineChart
    ChartViz --> PieChart
    
    style ReportsComponent fill:#e1f5ff
    style ToolbarActions fill:#fff4e1
    style ChartNodeComponent fill:#e1ffe1
    style ChartConfig fill:#ffe6cc
    style Visualization fill:#f5e1ff
```

---

## Data Flow

### Report Creation Flow

```mermaid
sequenceDiagram
    actor User
    participant UI as Reports UI
    participant Canvas as React Flow Canvas
    participant ChartNode as Chart Node
    participant API as FastAPI
    participant Agent as Reporting Agent
    participant Tools as ecommerce-toolset
    participant DB as PostgreSQL

    User->>UI: Click "Reports" tab
    UI->>Canvas: Load empty canvas
    Canvas-->>User: Display empty state
    
    User->>UI: Click "Add Chart"
    UI->>Canvas: Create new ChartNode
    Canvas->>ChartNode: Instantiate at random position
    ChartNode-->>User: Display empty node
    
    User->>ChartNode: Type: "Show me top 10<br/>products by revenue"
    User->>ChartNode: Click "Execute Query"
    
    ChartNode->>API: POST /reporting/validate<br/>{query, user_id, session_id}
    API->>Agent: Validate and generate SQL
    
    Agent->>Agent: Analyze natural language
    Agent->>Agent: Generate SQL:<br/>SELECT p.name,<br/>SUM(oi.quantity * oi.price) as revenue<br/>FROM products p<br/>JOIN order_items oi...
    
    Agent->>Tools: Execute SQL (preview: 10 rows)
    Tools->>DB: Run query
    DB-->>Tools: Result set (10 rows)
    Tools-->>Agent: Preview data
    
    Agent-->>API: Validation response:<br/>{valid: true, sql, preview_rows, columns}
    API-->>ChartNode: Response with data
    
    ChartNode->>ChartNode: Store SQL query
    ChartNode->>ChartNode: Update state with preview
    ChartNode->>ChartNode: Render chart visualization
    ChartNode-->>User: Display chart with data
    
    User->>ChartNode: Configure chart:<br/>• Type: bar<br/>• X-axis: name<br/>• Y-axis: revenue
    ChartNode->>ChartNode: Update chart configuration
    ChartNode-->>User: Chart auto-updates
```

---

### Report Save Flow

```mermaid
sequenceDiagram
    actor User
    participant UI as Reports UI
    participant API as FastAPI
    participant Session as Session Service
    participant State as Session State

    User->>UI: Click "Save" button
    UI->>UI: Collect report data:<br/>• Report name<br/>• All nodes<br/>• All edges
    
    UI->>API: POST /reports/save<br/>{name, nodes, edges, user_id, session_id}
    
    API->>API: Generate unique report_id<br/>(timestamp-based)
    
    API->>Session: Get session
    Session-->>API: Session object
    
    API->>API: Create report structure
    Note over API: {<br/>  report_id,<br/>  name,<br/>  nodes,<br/>  edges,<br/>  created_at,<br/>  node_count<br/>}
    
    API->>State: Save to session.state["saved_reports"][report_id]
    
    loop For each chart node
        API->>API: Extract chart config
        Note over API: {<br/>  chart_id,<br/>  report_id,<br/>  query,<br/>  chartType,<br/>  xAxis,<br/>  yAxis<br/>}
        API->>State: Save to session.state["saved_charts"][chart_id]
    end
    
    API->>Session: Persist session state<br/>(update_session or append_event)
    Session-->>API: State persisted
    
    API-->>UI: Response:<br/>{status: "success",<br/>report_id,<br/>message}
    
    UI->>UI: Show success toast
    UI-->>User: "Report 'Revenue Analysis' saved!"
```

---

### Report Load Flow

```mermaid
sequenceDiagram
    actor User
    participant UI as Reports UI
    participant Modal as Select Modal
    participant API as FastAPI
    participant Session as Session Service
    participant Canvas as React Flow Canvas

    User->>UI: Click "Load" button
    UI->>API: GET /reports/list?user_id&session_id
    
    API->>Session: Get session
    Session->>Session: Retrieve saved_reports
    Session-->>API: Reports list
    
    API-->>UI: {reports: [{report_id, name, node_count, created_at}]}
    
    UI->>Modal: Display report list
    Modal-->>User: Show options:<br/>"Revenue Analysis (3 nodes)"<br/>"Sales Dashboard (5 nodes)"
    
    User->>Modal: Select "Revenue Analysis"
    Modal->>UI: Selected report_id
    
    UI->>API: GET /reports/report-abc123?user_id&session_id
    
    API->>Session: Get session
    Session->>Session: Retrieve saved_reports[report_id]
    Session-->>API: Full report data
    
    API-->>UI: {report_id, name, nodes, edges, created_at}
    
    UI->>UI: Set report name
    
    loop For each node
        UI->>UI: Restore node:<br/>• Position<br/>• Configuration<br/>• Attach handlers
        UI->>Canvas: Add node
    end
    
    loop For each edge
        UI->>Canvas: Add edge
    end
    
    Canvas->>Canvas: Apply layout (fitView)
    Canvas-->>User: Display loaded report<br/>(charts empty - no data)
    
    Note over User,Canvas: User can now:<br/>1. Execute individual charts<br/>2. Execute all charts at once
```

---

### Report Execute Flow (SSE)

```mermaid
sequenceDiagram
    actor User
    participant UI as Reports UI
    participant Modal as Input Modal
    participant EventSource as EventSource<br/>(SSE)
    participant API as FastAPI
    participant Session as Session Service
    participant Agent as Reporting Agent
    participant DB as PostgreSQL

    User->>UI: Click "Execute Report"
    UI->>Modal: Show input modal
    Modal-->>User: Prompt for report_id
    
    User->>Modal: Enter "report-abc123"
    Modal->>UI: report_id
    
    UI->>EventSource: Create EventSource<br/>/reports/report-abc123/execute
    EventSource->>API: Open SSE connection
    
    API->>Session: Get session
    Session->>Session: Retrieve saved_reports[report_id]
    Session->>Session: Retrieve saved_charts for report
    Session-->>API: Report + charts
    
    API->>API: Build ordered chart list
    
    loop For each chart in report
        API->>API: Extract SQL query from chart
        
        API->>Agent: Execute SQL query
        Agent->>DB: Run query (limit 100)
        DB-->>Agent: Result set
        Agent-->>API: Chart data
        
        API->>EventSource: SSE: {"type": "progress",<br/>"chart_id": "chart-1",<br/>"chartData": [...]}
        EventSource->>UI: Event received
        
        UI->>UI: Find node by chart_id
        UI->>UI: Update node.data.chartData
        UI->>UI: Chart auto-refreshes
        UI-->>User: Chart updates with data
        
        Note over API: Small delay (50ms)
    end
    
    API->>EventSource: SSE: {"type": "complete",<br/>"report_id": "report-abc123",<br/>"message": "Done"}
    EventSource->>UI: Complete event
    
    UI->>EventSource: Close connection
    UI->>UI: Show success toast
    UI-->>User: "Report execution complete!"
```

---

## Chart Node Architecture

### ChartNode Component Structure

```mermaid
graph TB
    subgraph ChartNode["Chart Node Component"]
        Header["Header Section"]
        QuerySection["Query Section"]
        Controls["Controls Section"]
        Visualization["Visualization Section"]
    end
    
    subgraph Header["Header Section"]
        Label["Label Input<br/>(editable chart name)"]
        DeleteBtn["Delete Button"]
    end
    
    subgraph QuerySection["Query Section"]
        QueryInput["Textarea<br/>Natural language query input"]
        QueryState["Local State<br/>(query text)"]
    end
    
    subgraph Controls["Controls Section"]
        ChartTypeSelect["Chart Type Selector<br/>(Bar/Line/Pie)"]
        XAxisSelect["X-Axis Selector<br/>(from columns)"]
        YAxisSelect["Y-Axis Selector<br/>(from columns)"]
        ExecuteBtn["Execute Button<br/>(triggers validation)"]
    end
    
    subgraph Visualization["Visualization Section"]
        ChartContainer["Chart Container"]
        NoData["'No data' placeholder"]
        BarChart["Bar Chart<br/>(Recharts)"]
        LineChart["Line Chart<br/>(Recharts)"]
        PieChart["Pie Chart<br/>(Recharts)"]
    end
    
    QueryInput --> QueryState
    QueryState --> ExecuteBtn
    
    ExecuteBtn -->|Triggers| ParentHandler["Parent Handler<br/>onExecute(id, query)"]
    ParentHandler -->|API Call| Validate["/reporting/validate"]
    Validate -->|Updates| NodeData["Node Data:<br/>• sql<br/>• chartData<br/>• columns"]
    
    NodeData --> ChartTypeSelect
    NodeData --> XAxisSelect
    NodeData --> YAxisSelect
    NodeData --> ChartContainer
    
    ChartContainer -->|No data| NoData
    ChartContainer -->|Type: bar| BarChart
    ChartContainer -->|Type: line| LineChart
    ChartContainer -->|Type: pie| PieChart
    
    style ChartNode fill:#e1f5ff
    style Header fill:#fff4e1
    style QuerySection fill:#e1ffe1
    style Controls fill:#ffe6cc
    style Visualization fill:#f5e1ff
```

**Component Props:**
```typescript
interface ChartNodeData {
  label: string;              // Chart display name
  query: string;              // Natural language query
  chartType: 'bar' | 'line' | 'pie';
  chartData: Array<Record<string, any>>;
  columns: string[];          // Available column names
  xAxis?: string;             // Selected X-axis column
  yAxis?: string;             // Selected Y-axis column
  onExecute: (id: string, query: string) => void;
  onQueryChange: (id: string, query: string) => void;
  onChartConfigChange: (id: string, config: object) => void;
  onDelete: (id: string) => void;
}
```

### Chart Rendering (Recharts)

```mermaid
graph LR
    Data["Chart Data<br/>(from API)"] --> CheckEmpty{Data<br/>Empty?}
    
    CheckEmpty -->|Yes| NoData["Display:<br/>'No data'"]
    CheckEmpty -->|No| CheckType{Chart<br/>Type?}
    
    CheckType -->|bar| BarChart["Bar Chart"]
    CheckType -->|line| LineChart["Line Chart"]
    CheckType -->|pie| PieChart["Pie Chart"]
    
    subgraph BarChartComponents["Bar Chart Components"]
        BarChart --> BarGrid["CartesianGrid"]
        BarChart --> BarXAxis["XAxis (dataKey: xAxis)"]
        BarChart --> BarYAxis["YAxis"]
        BarChart --> BarTooltip["Tooltip"]
        BarChart --> BarBars["Bar (dataKey: yAxis)"]
    end
    
    subgraph LineChartComponents["Line Chart Components"]
        LineChart --> LineGrid["CartesianGrid"]
        LineChart --> LineXAxis["XAxis (dataKey: xAxis)"]
        LineChart --> LineYAxis["YAxis"]
        LineChart --> LineTooltip["Tooltip"]
        LineChart --> LineLine["Line (dataKey: yAxis)"]
    end
    
    subgraph PieChartComponents["Pie Chart Components"]
        PieChart --> PiePie["Pie<br/>(dataKey: yAxis,<br/>nameKey: xAxis)"]
        PieChart --> PieTooltip["Tooltip"]
        PieChart --> PieLabels["Labels (auto)"]
    end
    
    style Data fill:#e1f5ff
    style NoData fill:#FFB6C1
    style BarChartComponents fill:#87CEEB
    style LineChartComponents fill:#90EE90
    style PieChartComponents fill:#DDA0DD
```

**Chart Configuration:**
- **Responsive Container**: `width="100%"`, `height={200}`
- **Color Scheme**: Primary blue (`#3b82f6`)
- **Grid**: Dashed lines for readability
- **Tooltip**: Auto-generated on hover
- **Data Binding**: Dynamic via `dataKey` props

---

## Session State Structure

### Saved Reports

```javascript
session.state["saved_reports"] = {
  "report-abc123": {
    "report_id": "report-abc123",
    "name": "Revenue Analysis",
    "nodes": [
      {
        "id": "chart-1",
        "type": "chart",
        "position": {"x": 100, "y": 50},
        "data": {
          "label": "Top Products",
          "query": "SELECT ...",
          "chartType": "bar",
          "xAxis": "name",
          "yAxis": "revenue"
        }
      }
    ],
    "edges": [],
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-15T10:30:00Z",
    "node_count": 1
  }
}
```

### Saved Charts

```javascript
session.state["saved_charts"] = {
  "chart-1": {
    "chart_id": "chart-1",
    "report_id": "report-abc123",
    "query": "SELECT p.name, SUM(oi.quantity * oi.price) as revenue FROM products p JOIN order_items oi ON p.product_id = oi.product_id GROUP BY p.name ORDER BY revenue DESC LIMIT 10",
    "chartType": "bar",
    "xAxis": "name",
    "yAxis": "revenue"
  }
}
```

---

## API Endpoints Reference

### POST /reporting/validate

**Purpose**: Validate natural language query and generate SQL

**Request**:
```json
{
  "query": "Show me top 10 products by revenue",
  "user_id": "user123",
  "session_id": "session-456",
  "max_preview_rows": 10
}
```

**Response**:
```json
{
  "valid": true,
  "message": "Query validated successfully",
  "sql": "SELECT p.name, SUM(oi.quantity * oi.price) as revenue FROM products p JOIN order_items oi ON p.product_id = oi.product_id GROUP BY p.name ORDER BY revenue DESC LIMIT 10",
  "preview_rows": [
    {"name": "Product A", "revenue": 5000},
    {"name": "Product B", "revenue": 4500},
    ...
  ],
  "columns": ["name", "revenue"]
}
```

**Error Response**:
```json
{
  "valid": false,
  "message": "Unable to generate valid SQL from query",
  "sql": null,
  "preview_rows": [],
  "columns": []
}
```

---

### POST /reporting/execute

**Purpose**: Execute validated SQL query

**Request**:
```json
{
  "sql": "SELECT p.name, SUM(oi.quantity * oi.price) as revenue FROM products p JOIN order_items oi ON p.product_id = oi.product_id GROUP BY p.name ORDER BY revenue DESC LIMIT 10",
  "user_id": "user123",
  "session_id": "session-456",
  "limit": 100
}
```

**Response**:
```json
{
  "chartData": [
    {"name": "Product A", "revenue": 5000},
    {"name": "Product B", "revenue": 4500},
    ...
  ],
  "columns": ["name", "revenue"],
  "row_count": 10
}
```

---

### POST /reports/save

**Purpose**: Save report layout

**Request**:
```json
{
  "name": "Revenue Analysis",
  "nodes": [...],
  "edges": [],
  "user_id": "user123",
  "session_id": "session-456"
}
```

**Response**:
```json
{
  "status": "success",
  "report_id": "report-abc123",
  "message": "Report 'Revenue Analysis' saved successfully"
}
```

---

### GET /reports/list

**Purpose**: List all saved reports

**Query Parameters**:
- `user_id` (required)
- `session_id` (required)

**Response**:
```json
{
  "reports": [
    {
      "report_id": "report-abc123",
      "name": "Revenue Analysis",
      "node_count": 3,
      "created_at": "2024-01-15T10:30:00Z"
    }
  ]
}
```

---

### GET /reports/{report_id}

**Purpose**: Retrieve specific report

**Query Parameters**:
- `user_id` (required)
- `session_id` (required)

**Response**:
```json
{
  "report_id": "report-abc123",
  "name": "Revenue Analysis",
  "nodes": [...],
  "edges": [],
  "created_at": "2024-01-15T10:30:00Z",
  "updated_at": "2024-01-15T10:30:00Z"
}
```

---

### GET /reports/{report_id}/execute

**Purpose**: Execute all charts in report (SSE stream)

**Query Parameters**:
- `user_id` (required)
- `session_id` (required)

**Response**: Server-Sent Events stream

**Event Format**:
```
data: {"type": "progress", "chart_id": "chart-1", "chartData": [...]}

data: {"type": "progress", "chart_id": "chart-2", "chartData": [...]}

data: {"type": "complete", "report_id": "report-abc123", "message": "Report execution complete"}
```

---

### DELETE /reports/{report_id}

**Purpose**: Delete saved report

**Query Parameters**:
- `user_id` (required)
- `session_id` (required)

**Response**:
```json
{
  "status": "success",
  "message": "Report deleted successfully"
}
```

---

## React Flow Integration

### Node Types

```javascript
import { ChartNode } from './report-nodes/ChartNode';

export const nodeTypes = {
  chart: ChartNode
};

// Usage in ReactFlow
<ReactFlow
  nodes={nodes}
  edges={edges}
  nodeTypes={nodeTypes}
  onNodesChange={onNodesChange}
  onEdgesChange={onEdgesChange}
/>
```

### Node Creation

```javascript
const addChartNode = () => {
  const id = `chart-${nodeIdCounter.current++}`;
  const newNode = {
    id,
    type: 'chart',
    position: {
      x: Math.random() * 400 + 100,
      y: Math.random() * 300 + 50
    },
    data: {
      label: `Chart ${nodeIdCounter.current}`,
      chartType: 'bar',
      chartData: [],
      query: '',
      onExecute: handleExecuteQuery,
      onQueryChange: handleQueryChange,
      onChartConfigChange: handleChartConfigChange,
      onDelete: handleDeleteNode
    }
  };
  setNodes(nds => [...nds, newNode]);
};
```

### Event Handlers

```javascript
// Execute query and update node
const handleExecuteQuery = async (nodeId, query) => {
  const response = await fetch('/reporting/validate', {
    method: 'POST',
    body: JSON.stringify({ query, user_id, session_id })
  });
  
  const data = await response.json();
  
  if (data.valid) {
    setNodes(nds => nds.map(n => 
      n.id === nodeId 
        ? { 
            ...n, 
            data: { 
              ...n.data, 
              query: data.sql,
              chartData: data.preview_rows,
              columns: data.columns
            } 
          }
        : n
    ));
  }
};

// Update query text
const handleQueryChange = (nodeId, query) => {
  setNodes(nds => nds.map(n =>
    n.id === nodeId
      ? { ...n, data: { ...n.data, query } }
      : n
  ));
};

// Update chart configuration
const handleChartConfigChange = (nodeId, config) => {
  setNodes(nds => nds.map(n =>
    n.id === nodeId
      ? { ...n, data: { ...n.data, ...config } }
      : n
  ));
};

// Delete node
const handleDeleteNode = (nodeId) => {
  setNodes(nds => nds.filter(n => n.id !== nodeId));
  setEdges(eds => eds.filter(e => 
    e.source !== nodeId && e.target !== nodeId
  ));
};
```

---

## UI Components

### Toolbar

```jsx
<div className="reports-toolbar">
  <input 
    type="text" 
    value={reportName}
    onChange={(e) => setReportName(e.target.value)}
    placeholder="Report name"
  />
  
  <button onClick={addChartNode}>
    <BarChart3 size={18} />
    Add Chart
  </button>
  
  <button onClick={saveReport}>
    <Save size={18} />
    Save
  </button>
  
  <button onClick={loadReport}>
    <FolderOpen size={18} />
    Load
  </button>
  
  <button onClick={executeReport}>
    <Play size={18} />
    Execute
  </button>
  
  <button onClick={exportReport}>
    <Download size={18} />
    Export
  </button>
  
  <button onClick={clearAll} className="danger">
    <Trash2 size={18} />
    Clear
  </button>
</div>
```

### Modals

```jsx
// Confirm Modal
<ConfirmModal
  isOpen={confirmModal.isOpen}
  onClose={() => setConfirmModal({ ...confirmModal, isOpen: false })}
  onConfirm={confirmModal.onConfirm}
  title={confirmModal.title}
  message={confirmModal.message}
/>

// Select Modal (for loading reports)
<SelectModal
  isOpen={selectModal.isOpen}
  onClose={() => setSelectModal({ ...selectModal, isOpen: false })}
  onSelect={selectModal.onSelect}
  title="Load Report"
  message="Select a report to load:"
  options={['Report 1 (3 nodes)', 'Report 2 (5 nodes)']}
/>

// Input Modal (for execute report)
<InputModal
  isOpen={inputModal.isOpen}
  onClose={() => setInputModal({ ...inputModal, isOpen: false })}
  onSubmit={inputModal.onSubmit}
  title="Execute Report"
  placeholder="Enter report ID"
/>
```

---

## Styling

### Reports Container

```css
.reports-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #f9fafb;
}

.reports-toolbar {
  display: flex;
  gap: 12px;
  padding: 16px;
  background: white;
  border-bottom: 1px solid #e5e7eb;
}

.reports-flow-container {
  flex: 1;
  position: relative;
}
```

### Chart Node Styling

```css
.chart-node {
  background: white;
  border: 2px solid #3b82f6;
  border-radius: 8px;
  width: 400px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

.chart-node-header {
  padding: 12px;
  background: #3b82f6;
  color: white;
  display: flex;
  justify-content: space-between;
  border-radius: 6px 6px 0 0;
}

.chart-container {
  padding: 16px;
  min-height: 200px;
}
```

---

## Performance Considerations

1. **Lazy Execution**: Charts only execute when user clicks "Execute"
2. **Preview Data**: Validate endpoint returns limited rows (10) for quick feedback
3. **Debouncing**: Query input changes debounced to prevent excessive API calls
4. **Streaming**: Report execution uses SSE to prevent timeout on large reports
5. **Session Caching**: Reports stored in session for fast retrieval

---

## Error Handling

### Backend

```python
try:
    # Validate query
    result = await reporting_agent.run(query)
    return {"valid": True, "sql": result.sql, ...}
except Exception as e:
    logger.error(f"Query validation failed: {e}")
    return {"valid": False, "message": str(e)}
```

### Frontend

```javascript
try {
  const response = await fetch('/reporting/validate', {...});
  const data = await response.json();
  
  if (data.valid) {
    // Update node with results
  } else {
    // Show error in node
    toast.error(data.message);
  }
} catch (error) {
  toast.error('Failed to execute query');
}
```

---

## Future Enhancements

1. **Query History**: Track and reuse previous queries
2. **Scheduled Reports**: Auto-execute reports on schedule
3. **Email Distribution**: Send report results via email
4. **Dashboard Templates**: Pre-built report templates
5. **Data Refresh**: Auto-refresh charts on interval
6. **Export Formats**: PDF, Excel, CSV export
7. **Sharing**: Share reports with other users
8. **Permissions**: Role-based access control
9. **Version Control**: Track report changes over time
10. **Advanced Charts**: More chart types (scatter, heatmap, etc.)

---

## Related Files

### Backend
- `insights-api/api_service.py` - Report endpoints
- `insights-api/reporting_agent/agent.py` - Reporting agent

### Frontend
- `insights-app/src/components/Reports.jsx` - Main reports component
- `insights-app/src/components/report-nodes/ChartNode.jsx` - Chart node component
- `insights-app/src/components/report-nodes/nodes.css` - Chart node styles
- `insights-app/src/components/Modal.jsx` - Modal components

---

## Development Tips

### Adding a New Chart Type

1. Update chart type selector in ChartNode
2. Add rendering logic to `renderChart()` function
3. Test with sample data
4. Update documentation

### Debugging Reports

1. Check browser console for errors
2. Inspect SSE stream in Network tab
3. Verify session state in backend logs
4. Use React DevTools to inspect node state

### Testing Queries

1. Use /reporting/validate to test SQL generation
2. Verify preview data is correct
3. Test with edge cases (empty results, errors)
4. Check column extraction is accurate
