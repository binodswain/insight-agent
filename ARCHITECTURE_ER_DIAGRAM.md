# ER Diagram & Schema Architecture

## Overview

The ER Diagram feature provides interactive database schema visualization and exploration capabilities. It uses a combination of custom schema tools, AI agents, and React Flow for rendering.

---

## Architecture Components

### System Architecture

```mermaid
graph TB
    subgraph Frontend["Frontend Layer"]
        ReactApp["React App<br/>(insights-app)"]
        ERDiagram["ERDiagram Component<br/>React Flow Canvas"]
        TableChat["TableChat Component<br/>Schema Chat Interface"]
    end
    
    subgraph API["API Layer"]
        FastAPI["FastAPI Service<br/>(api_service.py)"]
        EREndpoint["/er-diagram<br/>GET"]
        SchemaEndpoint["/schema<br/>POST"]
        ChatEndpoint["/chat<br/>POST"]
    end
    
    subgraph Agents["Agent Layer"]
        Coordinator["Coordinator Agent<br/>gemini-2.5-pro"]
        SchemaAgent["Schema Agent<br/>gemini-2.5-pro<br/>Output: ERSchema"]
        SQLAgent["SQL Agent<br/>gemini-2.5-pro"]
    end
    
    subgraph Tools["Tools Layer"]
        SchemaTools["Custom Schema Tools"]
        GetSchema["get_database_schema()"]
        ListTables["list_database_tables()"]
        GetRelations["get_table_relationships()"]
    end
    
    subgraph Data["Data Layer"]
        SchemaService["Schema Service<br/>asyncpg"]
        PostgreSQL[("PostgreSQL<br/>ecommerce schema")]
    end
    
    ReactApp --> ERDiagram
    ReactApp --> TableChat
    ERDiagram --> EREndpoint
    TableChat --> SchemaEndpoint
    TableChat --> ChatEndpoint
    
    EREndpoint --> SchemaAgent
    SchemaEndpoint --> SchemaAgent
    ChatEndpoint --> Coordinator
    
    Coordinator --> SchemaAgent
    Coordinator --> SQLAgent
    
    SchemaAgent --> SchemaTools
    SchemaTools --> GetSchema
    SchemaTools --> ListTables
    SchemaTools --> GetRelations
    
    GetSchema --> SchemaService
    ListTables --> SchemaService
    GetRelations --> SchemaService
    
    SchemaService --> PostgreSQL
    
    style Frontend fill:#e1f5ff
    style API fill:#fff4e1
    style Agents fill:#ffe1f5
    style Tools fill:#e1ffe1
    style Data fill:#f5e1ff
```

---

## Schema Tools Architecture

### Custom Schema Tools

```mermaid
graph LR
    subgraph SchemaTools["Schema Tools (tools/schema_tools.py)"]
        GetSchema["get_database_schema()<br/>• Queries: information_schema<br/>• Returns: Complete schema"]
        ListTables["list_database_tables()<br/>• Queries: information_schema.tables<br/>• Returns: Table list"]
        GetRelations["get_table_relationships()<br/>• Queries: key_column_usage<br/>• Returns: FK relationships"]
    end
    
    SchemaService["Schema Service<br/>(schema_service.py)"]
    
    subgraph PostgreSQL["PostgreSQL Information Schema"]
        Tables["information_schema.tables"]
        Columns["information_schema.columns"]
        KeyUsage["information_schema.key_column_usage"]
        RefConstraints["information_schema.referential_constraints"]
    end
    
    GetSchema --> SchemaService
    ListTables --> SchemaService
    GetRelations --> SchemaService
    
    SchemaService --> Tables
    SchemaService --> Columns
    SchemaService --> KeyUsage
    SchemaService --> RefConstraints
    
    style SchemaTools fill:#e1ffe1
    style PostgreSQL fill:#f5e1ff
```

---

## Frontend Architecture

```mermaid
graph TB
    subgraph ReactApp["React Application"]
        App["App.jsx<br/>Main Component"]
        
        subgraph ERDiagramComp["ERDiagram Component"]
            ReactFlow["React Flow Canvas"]
            TableNodes["Custom Table Nodes<br/>• Columns<br/>• Data Types<br/>• Primary Keys 🔑"]
            Relationships["Relationship Edges<br/>• Foreign Keys<br/>• Animated Flow"]
            Layout["Auto-layout<br/>(dagre algorithm)"]
            Controls["Controls<br/>• Zoom<br/>• Pan<br/>• Minimap"]
        end
        
        subgraph TableChatComp["TableChat Component"]
            ChatInput["Natural Language Input"]
            ChatHistory["Message History"]
            MarkdownRenderer["Markdown Response<br/>Rendering"]
        end
    end
    
    App --> ERDiagramComp
    App --> TableChatComp
    
    ReactFlow --> TableNodes
    ReactFlow --> Relationships
    ReactFlow --> Layout
    ReactFlow --> Controls
    
    ChatInput --> MarkdownRenderer
    ChatHistory --> MarkdownRenderer
    
    ERDiagramComp -->|"GET /er-diagram"| API["FastAPI Backend"]
    TableChatComp -->|"POST /schema"| API
    
    style ReactApp fill:#e1f5ff
    style ERDiagramComp fill:#fff4e1
    style TableChatComp fill:#e1ffe1
```

---

## Data Flow

### ER Diagram Generation Flow

```mermaid
sequenceDiagram
    actor User
    participant React as React App<br/>(ERDiagram)
    participant API as FastAPI<br/>(api_service.py)
    participant Session as Session Service
    participant SchemaAgent as Schema Agent<br/>(gemini-2.5-pro)
    participant Tools as Schema Tools
    participant Service as Schema Service
    participant DB as PostgreSQL

    User->>React: Clicks "ER Diagram" tab
    React->>API: GET /er-diagram?user_id=xxx
    
    API->>Session: Get or create session
    Session-->>API: Session created
    
    API->>SchemaAgent: Invoke with prompt:<br/>"Generate complete ER diagram"
    
    SchemaAgent->>Tools: Call get_database_schema()
    Tools->>Service: Query schema data
    Service->>DB: SELECT * FROM information_schema.tables
    Service->>DB: SELECT * FROM information_schema.columns
    DB-->>Service: Table and column data
    Service-->>Tools: Structured schema
    Tools-->>SchemaAgent: Schema data
    
    SchemaAgent->>Tools: Call get_table_relationships()
    Tools->>Service: Query relationships
    Service->>DB: SELECT * FROM key_column_usage
    Service->>DB: SELECT * FROM referential_constraints
    DB-->>Service: Relationship data
    Service-->>Tools: FK relationships
    Tools-->>SchemaAgent: Relationships
    
    SchemaAgent->>SchemaAgent: Format as ERSchema<br/>(Pydantic)
    SchemaAgent-->>API: ERSchema JSON response
    
    API->>API: Process and format:<br/>• Extract tables<br/>• Extract relationships
    API-->>React: JSON response with<br/>tables + relationships
    
    React->>React: Parse response
    React->>React: Create React Flow nodes<br/>from tables
    React->>React: Create React Flow edges<br/>from relationships
    React->>React: Apply dagre auto-layout
    React->>React: Render canvas
    
    React-->>User: Display ER Diagram
```

### Schema Chat Flow

```mermaid
sequenceDiagram
    actor User
    participant React as TableChat<br/>Component
    participant API as FastAPI
    participant Coordinator as Coordinator<br/>Agent
    participant SchemaAgent as Schema Agent
    participant Tools as Schema Tools
    participant DB as PostgreSQL

    User->>React: Types: "What tables are<br/>related to orders?"
    React->>API: POST /schema<br/>{query: "...", user_id, session_id}
    
    API->>Coordinator: Route request
    Coordinator->>Coordinator: Analyze intent:<br/>Schema-related query
    Coordinator->>SchemaAgent: Delegate to Schema Agent
    
    SchemaAgent->>SchemaAgent: Analyze question
    SchemaAgent->>Tools: Call get_table_relationships()
    Tools->>DB: Query FK relationships
    DB-->>Tools: Relationship data
    Tools-->>SchemaAgent: Related tables
    
    SchemaAgent->>SchemaAgent: Generate natural<br/>language response
    
    SchemaAgent-->>Coordinator: Response with:<br/>• Explanation<br/>• Related tables<br/>• Sample queries
    Coordinator-->>API: Forward response
    API-->>React: JSON response
    
    React->>React: Parse response
    React->>React: Render in Markdown
    React-->>User: Display formatted answer
```

---

## ER Schema Output Format (Pydantic)

```python
# schema_agent/output_schema.py

class Column(BaseModel):
    name: str
    data_type: str
    is_nullable: bool = True
    is_primary_key: bool = False
    is_foreign_key: bool = False
    default_value: Optional[str] = None

class Table(BaseModel):
    name: str
    columns: List[Column]
    primary_keys: List[str] = []
    description: Optional[str] = None

class Relationship(BaseModel):
    from_table: str
    from_column: str
    to_table: str
    to_column: str
    relationship_type: str = "one-to-many"

class ERSchema(BaseModel):
    tables: List[Table]
    relationships: List[Relationship]
    summary: Optional[str] = None
    sample_queries: Optional[List[str]] = None
```

---

## Key API Endpoints

### `GET /er-diagram`

**Purpose**: Generate complete ER diagram visualization

**Parameters**: 
- `user_id` (query, optional): User identifier
- `session_id` (query, optional): Session identifier

**Response**:
```json
{
  "diagram": {
    "tables": [...],
    "relationships": [...]
  },
  "message": "ER diagram generated successfully"
}
```

**Usage**: Called by ERDiagram component on mount

---

### `POST /schema`

**Purpose**: Schema exploration via natural language

**Request Body**:
```json
{
  "query": "Show me all tables related to customers",
  "user_id": "default_user",
  "session_id": "optional-session-id"
}
```

**Response**:
```json
{
  "response": "The database has the following customer-related tables:\n\n1. **customers** - Stores customer information...",
  "session_id": "session-123"
}
```

**Usage**: Called by TableChat component for schema questions

---

## Database Schema (Ecommerce)

### Database Entity Relationship Diagram

```mermaid
erDiagram
    CATEGORIES ||--o{ PRODUCTS : contains
    CUSTOMERS ||--o{ ORDERS : places
    ORDERS ||--o{ ORDER_ITEMS : contains
    PRODUCTS ||--o{ ORDER_ITEMS : "ordered in"
    
    CATEGORIES {
        int category_id PK
        string name
        text description
    }
    
    PRODUCTS {
        int product_id PK
        string name
        text description
        decimal price
        int stock_quantity
        int category_id FK
        timestamp created_at
    }
    
    CUSTOMERS {
        int customer_id PK
        string email
        string first_name
        string last_name
        string phone
        text address
        timestamp created_at
    }
    
    ORDERS {
        int order_id PK
        int customer_id FK
        timestamp order_date
        string status
        decimal total_amount
    }
    
    ORDER_ITEMS {
        int order_item_id PK
        int order_id FK
        int product_id FK
        int quantity
        decimal price
        decimal subtotal
    }
```

### Relationships

1. **products → categories**: `category_id` FK
2. **orders → customers**: `customer_id` FK
3. **order_items → orders**: `order_id` FK
4. **order_items → products**: `product_id` FK

---

## React Flow Node Structure

### Custom Table Node

```jsx
<div className="table-node">
  <div className="table-header">
    <Database size={16} />
    <span>{tableName}</span>
  </div>
  <div className="table-columns">
    {columns.map(col => (
      <div className="column">
        {col.is_primary_key && "🔑 "}
        {col.name}: {col.data_type}
      </div>
    ))}
  </div>
</div>
```

### Edge Styling

```javascript
{
  id: `${from_table}-${to_table}`,
  source: from_table,
  target: to_table,
  type: 'smoothstep',
  animated: true,
  style: { stroke: '#3b82f6', strokeWidth: 2 }
}
```

---

## Performance Considerations

1. **Caching**: Schema data is cached in session state
2. **Lazy Loading**: ER diagram only generated when tab is selected
3. **Optimized Queries**: Schema tools use indexed system tables
4. **Auto-layout**: dagre library handles complex graph layouts efficiently

---

## Error Handling

### Backend

- Schema tool failures fallback to toolbox-core `pg-toolset`
- Database connection errors return 500 with detailed message
- Session failures are logged and handled gracefully

### Frontend

- Loading states during ER diagram generation
- Error messages displayed in UI
- Retry mechanism for failed requests

---

## Future Enhancements

1. **Schema Versioning**: Track schema changes over time
2. **Custom Views**: Save and restore custom ER diagram layouts
3. **Filtering**: Show/hide specific tables or relationships
4. **Export**: Export ER diagrams as PNG, SVG, or SQL DDL
5. **Annotations**: Add comments and documentation to schema elements

---

## Related Files

### Backend
- `insights-api/api_service.py` - API endpoints
- `insights-api/schema_agent/agent.py` - Schema Agent definition
- `insights-api/schema_agent/output_schema.py` - ERSchema Pydantic model
- `insights-api/tools/schema_tools.py` - Custom schema introspection tools
- `insights-api/schema_service.py` - Database schema service

### Frontend
- `insights-app/src/components/ERDiagram.jsx` - ER visualization component
- `insights-app/src/components/TableChat.jsx` - Schema chat interface
- `insights-app/src/App.jsx` - Main app with tab navigation

### Database
- `ecommerce_schema.sql` - PostgreSQL schema definition
