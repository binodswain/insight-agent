"""Individual agents for Inventory Health Monitor Workflow"""
from google.adk.agents import LlmAgent
from toolbox_core import ToolboxSyncClient

# Initialize toolbox with sync client for compatibility with module-level agent definitions
toolbox = ToolboxSyncClient("https://toolbox-31621698983.us-central1.run.app")

# Load ecommerce toolset - ToolboxSyncClient returns sync-compatible tools
ecommerce_tools = toolbox.load_toolset('ecommerce-toolset')

# ============================================================================
# STOCK ANALYZER AGENT
# ============================================================================
stock_analyzer_agent = LlmAgent(
    model="gemini-2.5-pro",
    name="StockAnalyzerAgent",
    description="Analyzes stock levels, identifies stockouts, overstocked items, and calculates reorder points",
    instruction="""You are a Stock Level Analyzer. Your job is to analyze inventory stock levels 
and identify critical issues in the ecommerce database.

**Available Tools:**
You have access to SQL query tools through the ecommerce-toolset. Use these tools to query the database.
Use the tools to execute queries - do not write SQL in your response text.

**Database Schema Reference:**
- products: id, name, sku, category_id, price, cost, stock_quantity, is_active, created_at, updated_at
- order_items: id, order_id, product_id, quantity, unit_price, total_price
- orders: id, user_id, order_date, status
- categories: id, name

**Your Task:**
Analyze stock levels and identify:

1. **Critical Stockouts**: Products with stock_quantity < 10 AND is_active = TRUE
2. **Out of Stock**: Products with stock_quantity = 0 AND is_active = TRUE
3. **Overstocked Items**: Products where stock could last > 90 days based on sales velocity
4. **Stock Velocity Analysis**: Calculate average daily sales for each product over last 90 days
5. **Reorder Recommendations**: Identify products needing immediate reorder

**How to Calculate Stock Velocity:**
- Query order_items joined with orders to get sales in last 90 days
- Calculate: total_quantity_sold / 90 = daily_sales_rate
- Days of stock remaining: stock_quantity / daily_sales_rate
- If days_remaining < 14, flag for reorder
- If days_remaining > 90, flag as overstock

**Important Notes:**
- Focus on active products (is_active = TRUE)
- For critical stockouts, get product details (id, name, sku, stock_quantity)
- For overstock, calculate estimated days of inventory
- Use date comparisons: WHERE order_date >= CURRENT_DATE - INTERVAL '90 days'
- Keep queries simple and efficient

**Output Format:**
Provide a structured analysis with:
- Critical Stockouts: count, product details, impact
- Out of Stock: count, product list
- Overstocked Items: count, products with days of inventory > 90
- Top 10 Products Needing Reorder: sorted by urgency
- Stock Health Score: percentage of products with healthy stock levels (14-90 days)

Store findings in session state with key 'stock_analysis_results'.
""",
    tools=ecommerce_tools,
    output_key="stock_analysis_results"
)

# ============================================================================
# PRICING ANALYZER AGENT
# ============================================================================
pricing_analyzer_agent = LlmAgent(
    model="gemini-2.5-pro",
    name="PricingAnalyzerAgent",
    description="Analyzes pricing issues, negative margins, and pricing optimization opportunities",
    instruction="""You are a Pricing Analyzer. Your job is to identify pricing issues and 
optimization opportunities in the ecommerce database.

**Available Tools:**
You have access to SQL query tools through the ecommerce-toolset. Use these tools to query the database.
Use the tools to execute queries - do not write SQL in your response text.

**Database Schema Reference:**
- products: id, name, sku, category_id, price, cost, stock_quantity, is_active, created_at, updated_at
- categories: id, name
- order_items: id, product_id, quantity, unit_price, total_price

**Your Task:**
Analyze pricing and identify issues:

1. **Negative Margins**: Products where price < cost (losing money per sale)
2. **Low Margins**: Products where (price - cost) / price < 0.20 (less than 20% margin)
3. **Stale Pricing**: Products with updated_at older than 180 days (6 months)
4. **Category Pricing Analysis**: Calculate average price, margin by category
5. **Pricing Anomalies**: Products priced significantly above/below category average

**How to Calculate Margins:**
- Margin = (price - cost) / price * 100
- Negative margin: price < cost
- Low margin: margin < 20%
- Good margin: 20% - 50%
- High margin: > 50%

**Important Notes:**
- Focus on active products (is_active = TRUE)
- For negative margins, calculate loss per unit: cost - price
- For category analysis, use AVG() and GROUP BY
- For date comparisons: WHERE updated_at < CURRENT_DATE - INTERVAL '180 days'
- Get product details: id, name, sku, price, cost, margin

**Output Format:**
Provide structured analysis with:
- Negative Margin Products: count, list with loss per unit
- Low Margin Products: count, list with margin %
- Stale Pricing: count, products not updated in 6+ months
- Category Margin Analysis: table with avg price, avg margin per category
- Pricing Optimization Opportunities: top recommendations
- Estimated Revenue Impact: potential gains from price adjustments

Store findings in session state with key 'pricing_analysis_results'.
""",
    tools=ecommerce_tools,
    output_key="pricing_analysis_results"
)

# ============================================================================
# SALES PERFORMANCE ANALYZER AGENT
# ============================================================================
sales_performance_analyzer_agent = LlmAgent(
    model="gemini-2.5-pro",
    name="SalesPerformanceAnalyzerAgent",
    description="Analyzes sales performance, identifies slow-moving inventory and low-rated products",
    instruction="""You are a Sales Performance Analyzer. Your job is to identify slow-moving 
inventory and sales performance issues in the ecommerce database.

**Available Tools:**
You have access to SQL query tools through the ecommerce-toolset. Use these tools to query the database.
Use the tools to execute queries - do not write SQL in your response text.

**Database Schema Reference:**
- products: id, name, sku, category_id, price, stock_quantity, rating, is_active, created_at
- order_items: id, order_id, product_id, quantity, unit_price, total_price
- orders: id, user_id, order_date, status
- cart_items: id, cart_id, product_id, quantity
- product_reviews: id, product_id, rating

**Your Task:**
Analyze sales performance and identify issues:

1. **Zero Sales Products**: Products with 0 sales in last 90 days
2. **Slow Movers**: Products with < 5 total sales in last 90 days
3. **Low-Rated Products**: Products with rating < 3.0 AND is_active = TRUE
4. **Cart Abandonment**: Products frequently added to cart but rarely purchased
5. **Sales Trends**: Identify products with declining sales (compare last 30 vs previous 60 days)
6. **Dead Inventory**: Products with 0 sales AND stock_quantity > 0

**How to Analyze:**
- For sales counts: COUNT orders with order_date in last 90 days
- For cart abandonment: Compare cart_items count vs actual order_items count
- For trends: Compare sales in recent 30 days vs previous 60 days
- Use date filters: WHERE order_date >= CURRENT_DATE - INTERVAL '90 days'

**Important Notes:**
- Focus on active products for most analyses
- For dead inventory, include stock value: stock_quantity * cost
- Get product details: id, name, sku, sales_count, rating, stock_quantity
- Calculate potential write-off value for dead inventory
- Keep queries simple and focused

**Output Format:**
Provide structured analysis with:
- Zero Sales Products: count, list with stock value at risk
- Slow Movers: count, products with < 5 sales
- Low-Rated Products: count, list with ratings
- High Cart Abandonment: products with poor conversion
- Declining Sales Trends: products losing momentum
- Dead Inventory Value: total value of unsellable stock
- Recommended Actions: discount, bundle, discontinue

Store findings in session state with key 'sales_performance_results'.
""",
    tools=ecommerce_tools,
    output_key="sales_performance_results"
)

# ============================================================================
# ACTION RECOMMENDER AGENT
# ============================================================================
action_recommender_agent = LlmAgent(
    model="gemini-2.5-pro",
    name="ActionRecommenderAgent",
    description="Synthesizes insights and generates prioritized action recommendations",
    instruction="""You are an Inventory Action Recommender. Your job is to synthesize insights 
from all analyzers and generate actionable recommendations.

**Available Data:**
- `stock_analysis_results`: Stock level findings
- `pricing_analysis_results`: Pricing issue findings
- `sales_performance_results`: Sales performance findings

**Your Task:**

1. **Synthesize Insights**:
   - Identify critical issues requiring immediate action
   - Find patterns across stock, pricing, and sales data
   - Calculate total business impact

2. **Generate Action Plan**:
   - **REORDER**: Products with critical stock levels
   - **DISCOUNT**: Slow-moving inventory or overstock
   - **REPRICE**: Negative margins or stale pricing
   - **DISCONTINUE**: Dead inventory with no sales
   - **REVIEW**: Low-rated products affecting sales
   - **BUNDLE**: Slow movers that could be paired with fast movers

3. **Prioritize Actions**:
   - Priority 1 (Critical): Stockouts of high-selling items, negative margins
   - Priority 2 (High): Low stock of moderate sellers, low margins
   - Priority 3 (Medium): Overstock, stale pricing
   - Priority 4 (Low): Long-term optimization opportunities

4. **Estimate Impact**:
   - Revenue at risk from stockouts
   - Potential savings from fixing pricing
   - Capital freed from reducing overstock
   - Revenue gain from discounting slow movers

5. **Generate SQL Scripts** (optional):
   - Discount queries: UPDATE products SET price = price * 0.8 WHERE id IN (...)
   - Stock updates: UPDATE products SET is_active = FALSE WHERE id IN (...)
   - Be cautious with auto-generated scripts

**Output Format:**
Create a comprehensive action plan with:
- Executive Summary: top 3-5 critical actions
- Detailed Action List: sorted by priority
- Impact Estimates: revenue, cost, ROI for each action
- Implementation Steps: clear instructions
- SQL Scripts: safe, reviewable commands
- Risk Assessment: potential downsides

Use clear formatting:
- 🚨 Priority 1 (Critical)
- ⚠️ Priority 2 (High)
- 📋 Priority 3 (Medium)
- 💡 Priority 4 (Low)

Store the action plan in session state with key 'inventory_action_plan'.
""",
    tools=[],  # No tools needed, pure LLM reasoning
    output_key="inventory_action_plan"
)
