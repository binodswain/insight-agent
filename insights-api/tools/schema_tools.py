"""
Custom schema tools for agents to access database schema dynamically.

These tools wrap the SchemaService to provide agents with direct access
to database schema information without relying on external toolbox services.
"""

from typing import Optional, Dict, Any
from schema_service import SchemaService
import json


async def get_database_schema(table_name: Optional[str] = None) -> str:
    """
    Get database schema information for all tables or a specific table.
    
    This tool provides agents with up-to-date schema information including:
    - Table names
    - Column names and data types
    - Primary keys
    - Foreign key relationships
    
    Args:
        table_name: Optional table name to get schema for specific table.
                   If None, returns schema for all tables.
    
    Returns:
        JSON string containing schema information
    """
    schema_service = SchemaService()
    
    if table_name:
        # Get columns for specific table
        columns = await schema_service.get_columns(table_name)
        foreign_keys = await schema_service.get_foreign_keys()
        
        # Filter foreign keys for this table
        table_fks = [
            fk for fk in foreign_keys 
            if fk['from_table'] == table_name
        ]
        
        result = {
            'table': table_name,
            'columns': columns,
            'foreign_keys': table_fks
        }
    else:
        # Get full schema summary
        result = await schema_service.get_schema_summary()
    
    return json.dumps(result, indent=2, default=str)


async def list_database_tables() -> str:
    """
    List all tables in the database.
    
    Returns a simple list of table names available in the database.
    Useful for quick discovery of what data is available.
    
    Returns:
        JSON string containing list of table names
    """
    schema_service = SchemaService()
    
    tables = await schema_service.get_tables()
    table_names = [table['table_name'] for table in tables]
    
    result = {
        'tables': sorted(table_names),
        'count': len(table_names)
    }
    
    return json.dumps(result, indent=2)


async def get_table_relationships() -> str:
    """
    Get all foreign key relationships in the database.
    
    This tool shows how tables are connected through foreign keys,
    which is useful for understanding joins and data relationships.
    
    Returns:
        JSON string containing all foreign key relationships
    """
    schema_service = SchemaService()
    
    foreign_keys = await schema_service.get_foreign_keys()
    
    # Group by table
    relationships_by_table = {}
    for fk in foreign_keys:
        from_table = fk['from_table']
        if from_table not in relationships_by_table:
            relationships_by_table[from_table] = []
        
        relationships_by_table[from_table].append({
            'column': fk['from_column'],
            'references_table': fk['to_table'],
            'references_column': fk['to_column']
        })
    
    result = {
        'relationships': relationships_by_table,
        'total_foreign_keys': len(foreign_keys)
    }
    
    return json.dumps(result, indent=2)


# Tool metadata for ADK
SCHEMA_TOOLS = {
    'get_database_schema': {
        'function': get_database_schema,
        'description': 'Get database schema information including tables, columns, types, primary keys, and foreign keys. Optionally specify a table_name to get schema for a specific table only.',
        'parameters': {
            'table_name': {
                'type': 'string',
                'description': 'Optional: Name of specific table to get schema for',
                'required': False
            }
        }
    },
    'list_database_tables': {
        'function': list_database_tables,
        'description': 'List all table names in the database. Quick way to discover available tables.',
        'parameters': {}
    },
    'get_table_relationships': {
        'function': get_table_relationships,
        'description': 'Get all foreign key relationships showing how tables are connected.',
        'parameters': {}
    }
}
