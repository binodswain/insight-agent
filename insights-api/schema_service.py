# schema_service.py
"""
Service module for fetching database schema metadata directly from PostgreSQL.
This provides a fast, deterministic alternative to using an LLM agent for schema introspection.
"""

import os
from typing import List, Dict, Any, Optional
import asyncpg
from dotenv import load_dotenv

# Load environment variables
load_dotenv()
load_dotenv(os.path.join(os.path.dirname(__file__), 'sql_agent', '.env'))


class SchemaService:
    """Service for retrieving database schema metadata."""
    
    def __init__(self):
        self.db_url = os.getenv('DATABASE_URL')
        # Don't raise error here - allow initialization without database
        # Methods that need database will raise errors when called
    
    async def get_connection(self) -> asyncpg.Connection:
        """Create and return a database connection."""
        if not self.db_url:
            raise ValueError("DATABASE_URL environment variable is not set. Cannot connect to database.")
        # Disable SSL certificate verification by passing ssl=False
        # This is necessary when the database has a non-compliant certificate
        return await asyncpg.connect(self.db_url, ssl=False)
    
    async def get_tables(self) -> List[Dict[str, Any]]:
        """
        Fetch all tables from the database schema.
        Returns table names and basic metadata.
        """
        query = """
        SELECT 
            table_name,
            table_schema
        FROM information_schema.tables
        WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
            AND table_type = 'BASE TABLE'
        ORDER BY table_name;
        """
        
        conn = await self.get_connection()
        try:
            rows = await conn.fetch(query)
            return [dict(row) for row in rows]
        finally:
            await conn.close()
    
    async def get_columns(self, table_name: Optional[str] = None) -> List[Dict[str, Any]]:
        """
        Fetch column information for tables.
        If table_name is provided, fetch only for that table.
        Otherwise, fetch for all tables.
        """
        base_query = """
        SELECT 
            c.table_name,
            c.column_name,
            c.data_type,
            c.is_nullable,
            c.column_default,
            c.ordinal_position,
            CASE 
                WHEN pk.column_name IS NOT NULL THEN true 
                ELSE false 
            END as is_primary_key
        FROM information_schema.columns c
        LEFT JOIN (
            SELECT ku.table_name, ku.column_name
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage ku
                ON tc.constraint_name = ku.constraint_name
                AND tc.table_schema = ku.table_schema
            WHERE tc.constraint_type = 'PRIMARY KEY'
                AND tc.table_schema NOT IN ('pg_catalog', 'information_schema')
        ) pk ON c.table_name = pk.table_name AND c.column_name = pk.column_name
        WHERE c.table_schema NOT IN ('pg_catalog', 'information_schema')
        """
        
        if table_name:
            query = base_query + " AND c.table_name = $1 ORDER BY c.ordinal_position;"
            params = [table_name]
        else:
            query = base_query + " ORDER BY c.table_name, c.ordinal_position;"
            params = []
        
        conn = await self.get_connection()
        try:
            if params:
                rows = await conn.fetch(query, *params)
            else:
                rows = await conn.fetch(query)
            return [dict(row) for row in rows]
        finally:
            await conn.close()
    
    async def get_foreign_keys(self) -> List[Dict[str, Any]]:
        """
        Fetch all foreign key relationships in the database.
        """
        query = """
        SELECT
            tc.table_name as from_table,
            kcu.column_name as from_column,
            ccu.table_name as to_table,
            ccu.column_name as to_column,
            tc.constraint_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
        JOIN information_schema.constraint_column_usage ccu
            ON ccu.constraint_name = tc.constraint_name
            AND ccu.table_schema = tc.table_schema
        WHERE tc.constraint_type = 'FOREIGN KEY'
            AND tc.table_schema NOT IN ('pg_catalog', 'information_schema')
        ORDER BY tc.table_name, kcu.column_name;
        """
        
        conn = await self.get_connection()
        try:
            rows = await conn.fetch(query)
            return [dict(row) for row in rows]
        finally:
            await conn.close()
    
    async def get_er_diagram(self) -> Dict[str, Any]:
        """
        Fetch complete ER diagram data including tables, columns, and relationships.
        Returns data in GraphSchema format suitable for ReactFlow visualization.
        """
        # Fetch all data in parallel
        columns_list = await self.get_columns()
        foreign_keys_list = await self.get_foreign_keys()
        
        # Group columns by table
        tables_map = {}
        for col in columns_list:
            table_name = col['table_name']
            if table_name not in tables_map:
                tables_map[table_name] = []
            
            # Determine if this column is a foreign key
            is_fk = any(
                fk['from_table'] == table_name and fk['from_column'] == col['column_name']
                for fk in foreign_keys_list
            )
            
            tables_map[table_name].append({
                'name': col['column_name'],
                'type': self._simplify_type(col['data_type']),
                'pk': col['is_primary_key'],
                'fk': is_fk,
                'nullable': col['is_nullable'] == 'YES'
            })
        
        # Create nodes
        nodes = []
        table_names = sorted(tables_map.keys())
        for idx, table_name in enumerate(table_names):
            # Calculate position in a grid layout
            cols_per_row = 3
            x = 50 + (idx % cols_per_row) * 350
            y = 50 + (idx // cols_per_row) * 250
            
            nodes.append({
                'id': table_name,
                'position': {'x': x, 'y': y},
                'data': {
                    'label': table_name,
                    'fields': tables_map[table_name]
                },
                'className': 'table-node'
            })
        
        # Create edges from foreign keys
        edges = []
        for fk in foreign_keys_list:
            edge_id = f"{fk['from_table']}.{fk['from_column']}-{fk['to_table']}.{fk['to_column']}"
            edges.append({
                'id': edge_id,
                'source': fk['from_table'],
                'target': fk['to_table'],
                'sourceHandle': f"{fk['from_table']}-{fk['from_column']}",
                'targetHandle': f"{fk['to_table']}-{fk['to_column']}",
                'label': '1:N',
                'type': 'smoothstep'
            })
        
        return {
            'nodes': nodes,
            'edges': edges
        }
    
    async def get_schema_summary(self) -> Dict[str, Any]:
        """
        Get a concise summary of the database schema for agent context.
        Returns a simplified version suitable for inclusion in session state.
        """
        columns_list = await self.get_columns()
        foreign_keys_list = await self.get_foreign_keys()
        
        # Group columns by table
        tables_summary = {}
        for col in columns_list:
            table_name = col['table_name']
            if table_name not in tables_summary:
                tables_summary[table_name] = {
                    'columns': [],
                    'primary_keys': [],
                    'foreign_keys': []
                }
            
            # Add column info
            col_info = {
                'name': col['column_name'],
                'type': self._simplify_type(col['data_type']),
                'nullable': col['is_nullable'] == 'YES'
            }
            tables_summary[table_name]['columns'].append(col_info)
            
            # Track primary keys
            if col['is_primary_key']:
                tables_summary[table_name]['primary_keys'].append(col['column_name'])
        
        # Add foreign key relationships
        for fk in foreign_keys_list:
            from_table = fk['from_table']
            if from_table in tables_summary:
                tables_summary[from_table]['foreign_keys'].append({
                    'column': fk['from_column'],
                    'references_table': fk['to_table'],
                    'references_column': fk['to_column']
                })
        
        return {
            'tables': tables_summary,
            'table_count': len(tables_summary),
            'relationship_count': len(foreign_keys_list)
        }
    
    @staticmethod
    def _simplify_type(data_type: str) -> str:
        """Simplify PostgreSQL data types for display."""
        type_map = {
            'character varying': 'varchar',
            'character': 'char',
            'timestamp without time zone': 'timestamp',
            'timestamp with time zone': 'timestamptz',
            'double precision': 'float',
            'bigint': 'bigint',
            'integer': 'integer',
            'smallint': 'smallint',
            'boolean': 'boolean',
            'text': 'text',
            'date': 'date',
            'numeric': 'numeric',
            'json': 'json',
            'jsonb': 'jsonb',
            'uuid': 'uuid'
        }
        return type_map.get(data_type.lower(), data_type)
