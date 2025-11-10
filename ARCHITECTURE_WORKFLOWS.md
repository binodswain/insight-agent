# Workflows Architecture

## Overview

The Workflows feature provides pre-built AI-powered analysis workflows for common ecommerce operations. Each workflow orchestrates multiple specialized agents using parallel and sequential execution patterns.

---

## Workflow Architecture Pattern

```mermaid
graph TB
    subgraph Frontend["Frontend Layer"]
        WorkflowUI["Workflow Component<br/>(Workflow.jsx)"]
        ProgressTracker["Progress Tracker"]
        ResultsDisplay["Results Display"]
    end
    
    subgraph API["API Layer - FastAPI"]
        DataQualityEndpoint["/workflow/data-quality<br/>POST"]
        InventoryHealthEndpoint["/workflow/inventory-health<br/>POST"]
        OrderAnomalyEndpoint["/workflow/order-anomaly<br/>POST"]
        CustomerInsightEndpoint["/workflow/customer-insight<br/>POST"]
    end
    
    subgraph Orchestration["Workflow Orchestration Layer"]
        SSEStream["SSE Stream<br/>Real-time Events"]
        SessionMgmt["Session Management"]
        StateHandler["State Handler"]
        ErrorHandler["Error Handler"]
    end
    
    subgraph WorkflowAgents["Workflow Agents (BaseAgent)"]
        DataQualityWF["Data Quality<br/>Workflow Agent"]
        InventoryHealthWF["Inventory Health<br/>Workflow Agent"]
        OrderAnomalyWF["Order Anomaly<br/>Workflow Agent"]
        CustomerInsightWF["Customer Insight<br/>Workflow Agent"]
    end
    
    subgraph Execution["Execution Patterns"]
        Sequential["Sequential Agent<br/>Ordered Execution"]
        Parallel["Parallel Agent<br/>Concurrent Execution"]
    end
    
    subgraph SubAgents["Sub-Agents (LlmAgent)"]
        Analyzers["Analysis Agents<br/>• Detect issues<br/>• Gather data"]
        Recommenders["Action Agents<br/>• Generate recommendations<br/>• Auto-remediate"]
    end
    
    subgraph Tools["Tools & Data"]
        EcommerceTools["ecommerce-toolset"]
        PostgreSQL[("PostgreSQL<br/>Database")]
    end
    
    WorkflowUI --> DataQualityEndpoint
    WorkflowUI --> InventoryHealthEndpoint
    WorkflowUI --> OrderAnomalyEndpoint
    WorkflowUI --> CustomerInsightEndpoint
    
    DataQualityEndpoint --> SSEStream
    InventoryHealthEndpoint --> SSEStream
    OrderAnomalyEndpoint --> SSEStream
    CustomerInsightEndpoint --> SSEStream
    
    SSEStream --> SessionMgmt
    SessionMgmt --> StateHandler
    StateHandler --> ErrorHandler
    
    SSEStream --> DataQualityWF
    SSEStream --> InventoryHealthWF
    SSEStream --> OrderAnomalyWF
    SSEStream --> CustomerInsightWF
    
    DataQualityWF --> Sequential
    InventoryHealthWF --> Sequential
    OrderAnomalyWF --> Parallel
    OrderAnomalyWF --> Sequential
    CustomerInsightWF --> Sequential
    CustomerInsightWF --> Parallel
    
    Sequential --> Analyzers
    Parallel --> Analyzers
    Analyzers --> Recommenders
    
    Analyzers --> EcommerceTools
    Recommenders --> EcommerceTools
    EcommerceTools --> PostgreSQL
    
    StateHandler -.Results.-> WorkflowUI
    ErrorHandler -.Errors.-> WorkflowUI
    
    style Frontend fill:#e1f5ff
    style API fill:#fff4e1
    style Orchestration fill:#ffe1f5
    style WorkflowAgents fill:#e1ffe1
    style Execution fill:#ffffcc
    style SubAgents fill:#ffe6cc
    style Tools fill:#f5e1ff
```

---

## Available Workflows

### 1. Data Quality Monitor

**Purpose**: Identify and report data quality issues across the database

**Endpoint**: `POST /workflow/data-quality`

**Architecture Pattern**: Sequential

```mermaid
graph LR
    Start([Start Workflow]) --> NullDetector["1. Null Value Detector<br/>• Scan for NULL values<br/>• High null rate detection<br/>• Missing data patterns"]
    NullDetector --> DuplicateFinder["2. Duplicate Finder<br/>• Detect duplicates<br/>• Check unique constraints<br/>• Report patterns"]
    DuplicateFinder --> IntegrityChecker["3. Integrity Checker<br/>• Validate FK relationships<br/>• Find orphaned records<br/>• Report violations"]
    IntegrityChecker --> OutlierDetector["4. Outlier Detector<br/>• Statistical outliers<br/>• Anomalous values<br/>• Suspicious data"]
    OutlierDetector --> QualityReporter["5. Quality Reporter<br/>• Synthesize findings<br/>• Generate quality score<br/>• Remediation plan"]
    QualityReporter --> End([Workflow Complete])
    
    style Start fill:#90EE90
    style End fill:#FFB6C1
    style NullDetector fill:#87CEEB
    style DuplicateFinder fill:#87CEEB
    style IntegrityChecker fill:#87CEEB
    style OutlierDetector fill:#87CEEB
    style QualityReporter fill:#FFA500
```

**Sub-Agents**:
- `null_value_detector_agent` - Scans for missing data
- `duplicate_record_finder_agent` - Finds duplicate entries
- `referential_integrity_checker_agent` - Validates FK relationships
- `outlier_detector_agent` - Identifies anomalies
- `data_quality_reporter_agent` - Generates final report

**Response Structure**:
```json
{
  "workflow": "data_quality",
  "status": "completed",
  "results": {
    "null_analysis": { ... },
    "duplicate_analysis": { ... },
    "integrity_analysis": { ... },
    "outlier_analysis": { ... },
    "quality_report": {
      "overall_score": 85,
      "issues_found": 12,
      "recommendations": [ ... ]
    }
  }
}
```

---

### 2. Inventory Health Monitor

**Purpose**: Comprehensive inventory health analysis and action planning

**Endpoint**: `POST /workflow/inventory-health`

**Architecture Pattern**: Sequential → Sequential

```mermaid
graph TB
    Start([Start Workflow]) --> Stage1["STAGE 1: Sequential Analysis"]
    
    Stage1 --> StockAnalyzer["1. Stock Analyzer<br/>• Analyze stock levels<br/>• Overstock/understock<br/>• Turnover rates"]
    StockAnalyzer --> PricingAnalyzer["2. Pricing Analyzer<br/>• Pricing strategy review<br/>• Pricing opportunities<br/>• Market positioning"]
    PricingAnalyzer --> SalesAnalyzer["3. Sales Performance<br/>• Sales velocity analysis<br/>• Slow-moving items<br/>• Bestsellers"]
    
    SalesAnalyzer --> Stage2["STAGE 2: Action Planning"]
    Stage2 --> ActionRecommender["4. Action Recommender<br/>• Synthesize analyses<br/>• Generate action plan<br/>• Prioritize recommendations"]
    
    ActionRecommender --> End([Workflow Complete])
    
    style Start fill:#90EE90
    style End fill:#FFB6C1
    style Stage1 fill:#FFD700
    style Stage2 fill:#FFD700
    style StockAnalyzer fill:#87CEEB
    style PricingAnalyzer fill:#87CEEB
    style SalesAnalyzer fill:#87CEEB
    style ActionRecommender fill:#FFA500
```

**Sub-Agents**:
- `stock_analyzer_agent` - Stock level analysis
- `pricing_analyzer_agent` - Pricing strategy review
- `sales_performance_analyzer_agent` - Sales velocity analysis
- `action_recommender_agent` - Action plan generation

**Execution Flow**:

```mermaid
sequenceDiagram
    actor User
    participant Frontend as Workflow UI
    participant API as FastAPI
    participant Session as Session Service
    participant Workflow as Inventory Health<br/>Workflow Agent
    participant Stock as Stock Analyzer
    participant Pricing as Pricing Analyzer
    participant Sales as Sales Analyzer
    participant Action as Action Recommender
    participant DB as PostgreSQL

    User->>Frontend: Select "Inventory Health"
    Frontend->>API: POST /workflow/inventory-health
    API->>Session: Create workflow session
    Session-->>API: Session ready
    
    API->>Workflow: Start workflow execution
    Workflow->>Frontend: SSE: "🏥 Starting Workflow..."
    
    Note over Workflow: STAGE 1: Sequential Analysis
    Workflow->>Frontend: SSE: "📊 Stage 1: Running analyses..."
    
    Workflow->>Stock: Execute Stock Analyzer
    Stock->>DB: Query stock levels
    DB-->>Stock: Stock data
    Stock->>Stock: Analyze inventory
    Stock-->>Workflow: Results: 23 low-stock, 8 overstock
    Workflow->>Frontend: SSE: Stock analysis complete
    
    Workflow->>Pricing: Execute Pricing Analyzer
    Pricing->>DB: Query pricing data
    DB-->>Pricing: Price data
    Pricing->>Pricing: Analyze pricing
    Pricing-->>Workflow: Results: 12 opportunities
    Workflow->>Frontend: SSE: Pricing analysis complete
    
    Workflow->>Sales: Execute Sales Analyzer
    Sales->>DB: Query sales data
    DB-->>Sales: Sales data
    Sales->>Sales: Analyze performance
    Sales-->>Workflow: Results: 15 slow-moving items
    Workflow->>Frontend: SSE: Sales analysis complete
    
    Workflow->>Frontend: SSE: "✅ Stage 1 Complete!"
    
    Note over Workflow: STAGE 2: Action Planning
    Workflow->>Frontend: SSE: "💡 Stage 2: Generating actions..."
    
    Workflow->>Action: Execute Action Recommender
    Action->>Action: Synthesize all findings
    Action->>Action: Generate action plan
    Action-->>Workflow: 5 high-priority actions
    Workflow->>Frontend: SSE: Action plan ready
    
    Workflow->>Frontend: SSE: "✨ Workflow Complete!"
    Frontend-->>User: Display complete results
```

**Response Structure**:
```json
{
  "workflow": "inventory_health",
  "status": "completed",
  "results": {
    "stock_analysis": {
      "low_stock_items": 23,
      "overstock_items": 8,
      "optimal_items": 119
    },
    "pricing_analysis": {
      "overpriced": 5,
      "underpriced": 7,
      "opportunities": 12
    },
    "sales_performance": {
      "slow_moving": 15,
      "fast_moving": 35
    },
    "action_plan": [
      {
        "priority": "high",
        "action": "Restock low inventory items",
        "items": [ ... ]
      }
    ]
  }
}
```

---

### 3. Order Anomaly Detection & Fraud Prevention

**Purpose**: Detect suspicious orders and prevent fraud

**Endpoint**: `POST /workflow/order-anomaly`

**Architecture Pattern**: Parallel → Sequential

```mermaid
graph TB
    Start([Start Workflow]) --> Stage1["STAGE 1: Parallel Detection"]
    
    Stage1 --> FraudDetector["1. Fraud Detector<br/>• Pattern matching<br/>• Velocity checks<br/>• Risk scoring"]
    Stage1 --> CalcValidator["2. Calculation Validator<br/>• Validate totals<br/>• Tax calculations<br/>• Verify discounts"]
    Stage1 --> StatusDetector["3. Status Anomaly<br/>• Workflow violations<br/>• Timestamp anomalies<br/>• State inconsistencies"]
    
    FraudDetector --> Sync1{Sync Point}
    CalcValidator --> Sync1
    StatusDetector --> Sync1
    
    Sync1 --> Stage2["STAGE 2: Sequential Actions"]
    Stage2 --> RiskClassifier["4. Risk Classifier<br/>• Aggregate findings<br/>• Classify risk levels<br/>• Prioritize issues"]
    RiskClassifier --> AutoRemediator["5. Auto Remediator<br/>• Auto-fix safe issues<br/>• Flag high-risk<br/>• Generate audit trail"]
    
    AutoRemediator --> End([Workflow Complete])
    
    style Start fill:#90EE90
    style End fill:#FFB6C1
    style Stage1 fill:#FFD700
    style Stage2 fill:#FFD700
    style FraudDetector fill:#87CEEB
    style CalcValidator fill:#87CEEB
    style StatusDetector fill:#87CEEB
    style Sync1 fill:#DDA0DD
    style RiskClassifier fill:#87CEEB
    style AutoRemediator fill:#FFA500
```

**Sub-Agents**:
- `fraud_detector_agent` - Fraud pattern detection
- `calculation_validator_agent` - Order calculation validation
- `status_anomaly_detector_agent` - Workflow anomaly detection
- `risk_classifier_agent` - Risk assessment and classification
- `auto_remediator_agent` - Automatic issue remediation

**Why Parallel?**: Detection agents run independently and can execute simultaneously for faster results.

**Execution Flow**:

```mermaid
sequenceDiagram
    actor User
    participant Frontend as Workflow UI
    participant API as FastAPI
    participant Workflow as Order Anomaly<br/>Workflow Agent
    participant Fraud as Fraud Detector
    participant Calc as Calculation Validator
    participant Status as Status Anomaly
    participant Risk as Risk Classifier
    participant Auto as Auto Remediator
    participant DB as PostgreSQL

    User->>Frontend: Select "Order Anomaly Detection"
    Frontend->>API: POST /workflow/order-anomaly
    
    API->>Workflow: Start workflow execution
    Workflow->>Frontend: SSE: "🔍 Starting Workflow..."
    
    Note over Workflow: STAGE 1: Parallel Detection
    Workflow->>Frontend: SSE: "🚀 Stage 1: Parallel detection..."
    
    par Parallel Execution
        Workflow->>Fraud: Execute Fraud Detector
        Fraud->>DB: Query order patterns
        DB-->>Fraud: Order data
        Fraud->>Fraud: Detect fraud patterns
        Fraud-->>Workflow: 3 suspicious patterns
    and
        Workflow->>Calc: Execute Calculator
        Calc->>DB: Query order totals
        DB-->>Calc: Calculation data
        Calc->>Calc: Validate calculations
        Calc-->>Workflow: 2 errors found
    and
        Workflow->>Status: Execute Status Detector
        Status->>DB: Query order statuses
        DB-->>Status: Status data
        Status->>Status: Detect anomalies
        Status-->>Workflow: 1 anomaly found
    end
    
    Workflow->>Frontend: SSE: Progress updates (parallel)
    Workflow->>Frontend: SSE: "✅ Stage 1 Complete!"
    
    Note over Workflow: STAGE 2: Sequential Actions
    Workflow->>Frontend: SSE: "⚖️ Stage 2: Classifying risks..."
    
    Workflow->>Risk: Execute Risk Classifier
    Risk->>Risk: Aggregate findings (6 total)
    Risk->>Risk: Classify: 1 high, 2 medium, 3 low
    Risk-->>Workflow: Risk classification
    Workflow->>Frontend: SSE: Risk classification done
    
    Workflow->>Auto: Execute Auto Remediator
    Auto->>Auto: Process low-risk (3)
    Auto->>DB: Auto-fix safe issues
    Auto->>Auto: Flag high-risk (3)
    Auto-->>Workflow: Remediation results
    Workflow->>Frontend: SSE: Remediation complete
    
    Workflow->>Frontend: SSE: "✨ Workflow Complete!"
    Frontend-->>User: Display complete results
```

**Response Structure**:
```json
{
  "workflow": "order_anomaly",
  "status": "completed",
  "results": {
    "fraud_detection": {
      "suspicious_orders": 3,
      "patterns": [ ... ]
    },
    "calculation_validation": {
      "errors_found": 2,
      "affected_orders": [ ... ]
    },
    "status_anomalies": {
      "anomalies_found": 1,
      "details": [ ... ]
    },
    "risk_classification": {
      "high_risk": 1,
      "medium_risk": 2,
      "low_risk": 3
    },
    "remediation_results": {
      "auto_fixed": 3,
      "flagged_for_review": 3
    }
  }
}
```

---

### 4. Customer Insight & Segmentation Engine

**Purpose**: Analyze customer behavior and create actionable segments

**Endpoint**: `POST /workflow/customer-insight`

**Architecture Pattern**: Sequential → Parallel → Sequential

```mermaid
graph TB
    Start([Start Workflow]) --> Stage1["STAGE 1: Data Collection"]
    
    Stage1 --> BehaviorAnalyzer["1. Behavior Analyzer<br/>• Purchase history<br/>• Browsing patterns<br/>• Engagement metrics"]
    
    BehaviorAnalyzer --> Stage2["STAGE 2: Parallel Analysis"]
    
    Stage2 --> RFMAnalyzer["2. RFM Analyzer<br/>• Recency/Frequency/Monetary<br/>• Customer lifetime value<br/>• Churn prediction"]
    Stage2 --> CohortAnalyzer["3. Cohort Analyzer<br/>• Cohort identification<br/>• Retention analysis<br/>• Growth metrics"]
    Stage2 --> AffinityAnalyzer["4. Affinity Analyzer<br/>• Purchase correlations<br/>• Category preferences<br/>• Cross-sell opportunities"]
    
    RFMAnalyzer --> Sync1{Sync Point}
    CohortAnalyzer --> Sync1
    AffinityAnalyzer --> Sync1
    
    Sync1 --> Stage3["STAGE 3: Action Planning"]
    Stage3 --> SegmentSynthesizer["5. Segment Synthesizer<br/>• Create segments<br/>• Define characteristics<br/>• Calculate segment value"]
    SegmentSynthesizer --> MarketingPlanner["6. Marketing Planner<br/>• Targeted campaigns<br/>• Retention strategies<br/>• Personalization rules"]
    
    MarketingPlanner --> End([Workflow Complete])
    
    style Start fill:#90EE90
    style End fill:#FFB6C1
    style Stage1 fill:#FFD700
    style Stage2 fill:#FFD700
    style Stage3 fill:#FFD700
    style BehaviorAnalyzer fill:#87CEEB
    style RFMAnalyzer fill:#87CEEB
    style CohortAnalyzer fill:#87CEEB
    style AffinityAnalyzer fill:#87CEEB
    style Sync1 fill:#DDA0DD
    style SegmentSynthesizer fill:#87CEEB
    style MarketingPlanner fill:#FFA500
```

**Sub-Agents**:
- `customer_behavior_analyzer_agent` - Behavioral data collection
- `rfm_analyzer_agent` - RFM analysis
- `cohort_analyzer_agent` - Cohort analysis
- `product_affinity_analyzer_agent` - Product relationship analysis
- `segment_synthesizer_agent` - Segment creation
- `marketing_action_planner_agent` - Campaign recommendations

**Complex Pattern**: Uses all three orchestration types for optimal performance.

---

## Workflow Execution Architecture

### Server-Sent Events (SSE) Streaming

All workflows use SSE for real-time progress updates:

```mermaid
sequenceDiagram
    participant Browser as Browser<br/>(EventSource)
    participant API as FastAPI<br/>(SSE Endpoint)
    participant Workflow as Workflow Agent
    participant Agents as Sub-Agents

    Browser->>API: Open EventSource connection<br/>/workflow/inventory-health
    API->>API: Create async generator
    API->>Workflow: Start workflow execution
    
    loop For each agent/step
        Workflow->>Agents: Execute sub-agent
        Agents-->>Workflow: Yield progress event
        Workflow->>API: Yield event
        API->>Browser: data: {"type": "progress", ...}
        Browser->>Browser: Update UI
    end
    
    Workflow->>API: Yield complete event
    API->>Browser: data: {"type": "complete", ...}
    Browser->>Browser: Close EventSource
    Browser->>Browser: Show final results
```

### Event Types

```mermaid
graph LR
    Events[Event Types] --> Progress["progress<br/>Progress updates<br/>from agents"]
    Events --> Result["result<br/>Intermediate<br/>results"]
    Events --> Error["error<br/>Error<br/>messages"]
    Events --> Complete["complete<br/>Workflow<br/>completion"]
    
    style Events fill:#FFD700
    style Progress fill:#87CEEB
    style Result fill:#90EE90
    style Error fill:#FFB6C1
    style Complete fill:#DDA0DD
```

**SSE Event Format:**
```javascript
// Progress event
data: {"type": "progress", "message": "Analyzing stock levels..."}

// Result event
data: {"type": "result", "content": {...}, "agent": "StockAnalyzer"}

// Error event
data: {"type": "error", "message": "Database connection failed"}

// Complete event
data: {"type": "complete", "message": "Workflow finished successfully"}
```

---

## Agent Orchestration Patterns

### Sequential Pattern

```python
sequential_agent = SequentialAgent(
    name="SequentialAnalyzers",
    sub_agents=[
        agent_1,
        agent_2,
        agent_3
    ]
)

# Executes: agent_1 → agent_2 → agent_3
# Use when: Order matters, later agents need earlier results
```

**Advantages**:
- Predictable execution order
- Later agents can use results from earlier agents
- Easier to debug

**Use Cases**:
- Data quality checks (sequential validation)
- Inventory analysis (build on previous insights)

---

### Parallel Pattern

```python
parallel_agent = ParallelAgent(
    name="ParallelDetectors",
    sub_agents=[
        detector_1,
        detector_2,
        detector_3
    ]
)

# Executes: detector_1 ∥ detector_2 ∥ detector_3
# Use when: Independent operations, speed is critical
```

**Advantages**:
- Faster execution (concurrent operations)
- Independent results
- Better resource utilization

**Use Cases**:
- Fraud detection (parallel checks)
- Customer analysis (independent metrics)

---

### Hybrid Pattern

```python
# Stage 1: Sequential data collection
stage1 = SequentialAgent(sub_agents=[data_collector])

# Stage 2: Parallel analysis
stage2 = ParallelAgent(sub_agents=[analyzer_1, analyzer_2, analyzer_3])

# Stage 3: Sequential synthesis
stage3 = SequentialAgent(sub_agents=[synthesizer, action_planner])

# Custom workflow orchestrates stages
async def _run_async_impl(self, ctx):
    # Stage 1
    async for event in stage1.run_async(ctx):
        yield event
    
    # Stage 2
    async for event in stage2.run_async(ctx):
        yield event
    
    # Stage 3
    async for event in stage3.run_async(ctx):
        yield event
```

**Advantages**:
- Combines best of both approaches
- Optimal performance and correctness
- Flexible architecture

**Use Cases**:
- Customer insight workflow
- Complex multi-stage analyses

---

## Session State Management

### State Keys by Workflow

**Data Quality**:
- `null_analysis_results`
- `duplicate_analysis_results`
- `integrity_analysis_results`
- `outlier_analysis_results`
- `data_quality_report`

**Inventory Health**:
- `stock_analysis_results`
- `pricing_analysis_results`
- `sales_performance_results`
- `inventory_action_plan`

**Order Anomaly**:
- `fraud_detection_results`
- `calculation_validation_results`
- `status_anomaly_results`
- `risk_classification_results`
- `auto_remediation_results`

**Customer Insight**:
- `customer_behavior_results`
- `rfm_analysis_results`
- `cohort_analysis_results`
- `product_affinity_results`
- `customer_segments`
- `marketing_action_plan`

---

## Frontend Integration

### Workflow Component (`components/Workflow.jsx`)

```jsx
const Workflow = () => {
  const [activeWorkflow, setActiveWorkflow] = useState(null);
  const [progress, setProgress] = useState([]);
  const [results, setResults] = useState(null);
  
  const runWorkflow = (workflowType) => {
    const eventSource = new EventSource(
      `/workflow/${workflowType}?user_id=${userId}&session_id=${sessionId}`
    );
    
    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      handleWorkflowEvent(data);
    };
  };
  
  return (
    <div className="workflow-container">
      <WorkflowSelector onSelect={runWorkflow} />
      <ProgressTracker progress={progress} />
      <ResultsDisplay results={results} />
    </div>
  );
};
```

### Workflow-Specific Components

- `CustomerInsightWorkflow.jsx` - Customer insights display
- `InventoryHealthWorkflow.jsx` - Inventory health dashboard
- `OrderAnomalyWorkflow.jsx` - Anomaly detection results

---

## Error Handling

### Backend

```python
try:
    async for event in workflow_agent.run_async(ctx):
        yield sse_message('progress', event)
except Exception as e:
    logger.error(f"Workflow error: {e}")
    yield sse_message('error', str(e))
finally:
    yield sse_message('complete', 'Workflow finished')
```

### Frontend

```javascript
eventSource.onerror = (error) => {
  console.error('Workflow error:', error);
  toast.error('Workflow execution failed');
  eventSource.close();
};
```

---

## Performance Considerations

1. **Parallel Execution**: Used for independent operations
2. **Session State**: Results cached for quick access
3. **Streaming**: Real-time updates prevent timeout issues
4. **Resource Limits**: LLM rate limits respected
5. **Timeout Handling**: Long-running workflows monitored

---

## Adding a New Workflow

### Step 1: Create Workflow Directory

```bash
mkdir insights-api/workflows/my_workflow
cd insights-api/workflows/my_workflow
touch __init__.py agent.py agents.py
```

### Step 2: Define Sub-Agents (`agents.py`)

```python
from google.adk.agents.llm_agent import Agent

analyzer_agent = Agent(
    model='gemini-2.5-pro',
    name='MyAnalyzer',
    instruction='Analyze data...',
    tools=tools
)
```

### Step 3: Create Workflow Agent (`agent.py`)

```python
from google.adk.agents import BaseAgent, SequentialAgent

class MyWorkflowAgent(BaseAgent):
    def __init__(self):
        sequential_agent = SequentialAgent(
            name="MySequentialAgents",
            sub_agents=[analyzer_agent, recommender_agent]
        )
        super().__init__(name="MyWorkflow", sub_agents=[sequential_agent])
    
    async def _run_async_impl(self, ctx):
        # Orchestration logic
        pass

my_workflow_agent = MyWorkflowAgent()
```

### Step 4: Add API Endpoint (`api_service.py`)

```python
@api_router.post("/workflow/my-workflow")
async def run_my_workflow(user_id: str, session_id: Optional[str] = None):
    # Import workflow
    from workflows.my_workflow.agent import my_workflow_agent
    
    # Execute with SSE streaming
    async def event_generator():
        session = await get_or_create_session(...)
        ctx = InvocationContext(session=session)
        
        async for event in my_workflow_agent.run_async(ctx):
            yield format_sse_event(event)
    
    return StreamingResponse(event_generator(), media_type='text/event-stream')
```

### Step 5: Add Frontend Component

```jsx
// MyWorkflow.jsx
export default function MyWorkflow() {
  const runWorkflow = () => {
    const eventSource = new EventSource('/workflow/my-workflow?...');
    // Handle events
  };
  
  return <div>...</div>;
}
```

---

## Related Files

### Backend
- `insights-api/api_service.py` - Workflow endpoints
- `insights-api/workflows/*/agent.py` - Workflow orchestrators
- `insights-api/workflows/*/agents.py` - Sub-agent definitions

### Frontend
- `insights-app/src/components/Workflow.jsx` - Main workflow component
- `insights-app/src/components/*Workflow.jsx` - Workflow-specific UIs

---

## Future Enhancements

1. **Workflow Templates**: User-defined custom workflows
2. **Scheduling**: Automated workflow execution
3. **Notifications**: Email/SMS alerts on completion
4. **Workflow History**: Track and compare historical runs
5. **A/B Testing**: Compare different workflow configurations
