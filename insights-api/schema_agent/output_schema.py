from typing import List, Optional
from pydantic import BaseModel, Field


class Column(BaseModel):
    name: str = Field(..., description="Column name")
    type: Optional[str] = Field(None, description="Data type")
    nullable: bool = Field(True, description="Whether the column is nullable")
    primary_key: bool = Field(False, description="Whether the column is part of the primary key")


class ForeignKey(BaseModel):
    column: str = Field(..., description="Column in this table")
    references: dict = Field(..., description="Reference target {table, column}")


class Table(BaseModel):
    name: str = Field(..., description="Table name")
    columns: List[Column] = Field(default_factory=list, description="List of columns")
    primary_key: List[str] = Field(default_factory=list, description="Primary key columns")
    foreign_keys: List[ForeignKey] = Field(default_factory=list, description="Foreign keys")


class Relationship(BaseModel):
    from_table: str = Field(..., description="Source table")
    to_table: str = Field(..., description="Target table")
    from_column: str = Field(..., description="Source column")
    to_column: str = Field(..., description="Target column")
    type: Optional[str] = Field(None, description="Relationship type: one-to-many, many-to-one, one-to-one")


class ERSchema(BaseModel):
    sample_queries: List[str] = Field(default_factory=list, description="Sample queries in natural language English")


# Graph representation that the frontend can consume directly
class GraphNode(BaseModel):
    id: str = Field(..., description="Node id (table name)")
    position: Optional[dict] = Field(None, description="Optional position {x,y}")
    data: Optional[dict] = Field(default_factory=dict, description="Node data (label, fields)")
    className: Optional[str] = Field(None, description="Optional CSS class")


class GraphEdge(BaseModel):
    id: str = Field(..., description="Edge id")
    source: str = Field(..., description="Source node id")
    target: str = Field(..., description="Target node id")
    sourceHandle: Optional[str] = Field(None)
    targetHandle: Optional[str] = Field(None)
    label: Optional[str] = Field(None)


class GraphSchema(BaseModel):
    nodes: List[GraphNode] = Field(default_factory=list)
    edges: List[GraphEdge] = Field(default_factory=list)

