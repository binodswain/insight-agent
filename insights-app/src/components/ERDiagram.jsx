import { useState, useCallback, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
    ReactFlow,
    applyNodeChanges,
    applyEdgeChanges,
    addEdge,
    Background,
    Controls,
    MiniMap,
    Handle,
    Position,
    useReactFlow,
    ReactFlowProvider,
} from "@xyflow/react";
import { Table, Key, Sparkles } from "lucide-react";
import "@xyflow/react/dist/style.css";
import TableChat from "./TableChat";

const initialNodes = [
    {
        id: "users",
        position: { x: 50, y: 50 },
        data: {
            label: "User",
            fields: [
                { name: "id", type: "integer", pk: true },
                { name: "email", type: "character" },
                { name: "username", type: "character" },
                { name: "createdAt", type: "timestamp" },
            ],
        },
        className: "table-node",
    },
    {
        id: "posts",
        position: { x: 350, y: 50 },
        data: {
            label: "Post",
            fields: [
                { name: "id", type: "integer", pk: true },
                { name: "title", type: "character" },
                { name: "content", type: "character" },
                { name: "userId", type: "integer", fk: true },
                { name: "createdAt", type: "timestamp" },
            ],
        },
        className: "table-node",
    },
    {
        id: "comments",
        position: { x: 700, y: 50 },
        data: {
            label: "Comment",
            fields: [
                { name: "id", type: "integer", pk: true },
                { name: "content", type: "character" },
                { name: "userId", type: "integer", fk: true },
                { name: "postId", type: "integer", fk: true },
                { name: "createdAt", type: "timestamp" },
            ],
        },
        className: "table-node",
    },
    {
        id: "categories",
        position: { x: 350, y: 300 },
        data: {
            label: "Category",
            fields: [
                { name: "id", type: "integer", pk: true },
                { name: "name", type: "character" },
                { name: "description", type: "character" },
            ],
        },
        className: "table-node",
    },
    {
        id: "post_categories",
        position: { x: 350, y: 500 },
        data: {
            label: "PostCategory",
            fields: [
                { name: "postId", type: "integer", pk: true, fk: true },
                { name: "categoryId", type: "integer", pk: true, fk: true },
            ],
        },
        className: "table-node",
    },
];

const initialEdges = [
    {
        id: "users.id-posts.userId",
        source: "users",
        sourceHandle: "users-id",
        target: "posts",
        targetHandle: "posts-userId",
        type: "smoothstep",
        label: "1:N",
        labelStyle: { fill: "#6b7280", fontSize: 11, fontWeight: 500 },
        labelBgStyle: {
            fill: "#ffffff",
            stroke: "#e5e7eb",
            strokeWidth: 1,
            rx: 4,
        },
        style: { strokeWidth: 2, stroke: "#cbd5e1" },
        markerEnd: { type: "arrowclosed" },
        animated: false,
    },
    {
        id: "users.id-comments.userId",
        source: "users",
        sourceHandle: "users-id",
        target: "comments",
        targetHandle: "comments-userId",
        type: "smoothstep",
        label: "1:N",
        labelStyle: { fill: "#6b7280", fontSize: 11, fontWeight: 500 },
        labelBgStyle: {
            fill: "#ffffff",
            stroke: "#e5e7eb",
            strokeWidth: 1,
            rx: 4,
        },
        style: { strokeWidth: 2, stroke: "#cbd5e1" },
        markerEnd: { type: "arrowclosed" },
        animated: false,
    },
    {
        id: "posts.id-comments.postId",
        source: "posts",
        sourceHandle: "posts-id",
        target: "comments",
        targetHandle: "comments-postId",
        type: "smoothstep",
        label: "1:N",
        labelStyle: { fill: "#6b7280", fontSize: 11, fontWeight: 500 },
        labelBgStyle: {
            fill: "#ffffff",
            stroke: "#e5e7eb",
            strokeWidth: 1,
            rx: 4,
        },
        style: { strokeWidth: 2, stroke: "#cbd5e1" },
        markerEnd: { type: "arrowclosed" },
        animated: false,
    },
    {
        id: "posts.id-post_categories.postId",
        source: "posts",
        sourceHandle: "posts-id",
        target: "post_categories",
        targetHandle: "post_categories-postId",
        type: "smoothstep",
        label: "1:N",
        labelStyle: { fill: "#6b7280", fontSize: 11, fontWeight: 500 },
        labelBgStyle: {
            fill: "#ffffff",
            stroke: "#e5e7eb",
            strokeWidth: 1,
            rx: 4,
        },
        style: { strokeWidth: 2, stroke: "#cbd5e1" },
        markerEnd: { type: "arrowclosed" },
        animated: false,
    },
    {
        id: "categories.id-post_categories.categoryId",
        source: "categories",
        sourceHandle: "categories-id",
        target: "post_categories",
        targetHandle: "post_categories-categoryId",
        type: "smoothstep",
        label: "1:N",
        labelStyle: { fill: "#6b7280", fontSize: 11, fontWeight: 500 },
        labelBgStyle: {
            fill: "#ffffff",
            stroke: "#e5e7eb",
            strokeWidth: 1,
            rx: 4,
        },
        style: { strokeWidth: 2, stroke: "#cbd5e1" },
        markerEnd: { type: "arrowclosed" },
        animated: false,
    },
];

// Skeleton loading nodes
const skeletonNodes = [
    {
        id: "skeleton-1",
        position: { x: 50, y: 50 },
        data: {
            label: "",
            fields: [
                { name: "", type: "", skeleton: true },
                { name: "", type: "", skeleton: true },
                { name: "", type: "", skeleton: true },
                { name: "", type: "", skeleton: true },
                { name: "", type: "", skeleton: true },
            ],
            skeleton: true,
        },
        className: "table-node",
    },
    {
        id: "skeleton-2",
        position: { x: 400, y: 50 },
        data: {
            label: "",
            fields: [
                { name: "", type: "", skeleton: true },
                { name: "", type: "", skeleton: true },
                { name: "", type: "", skeleton: true },
                { name: "", type: "", skeleton: true },
                { name: "", type: "", skeleton: true },
            ],
            skeleton: true,
        },
        className: "table-node",
    },
    {
        id: "skeleton-3",
        position: { x: 750, y: 50 },
        data: {
            label: "",
            fields: [
                { name: "", type: "", skeleton: true },
                { name: "", type: "", skeleton: true },
                { name: "", type: "", skeleton: true },
                { name: "", type: "", skeleton: true },
            ],
            skeleton: true,
        },
        className: "table-node",
    },
];

function ERDiagramContent({ onLoadSchema, isLoadingProp }) {
    const [nodes, setNodes] = useState(skeletonNodes);
    const [edges, setEdges] = useState([]);
    const [selectedTable, setSelectedTable] = useState(null);
    const [schemaError, setSchemaError] = useState(null);
    const { fitView } = useReactFlow();
    const NAVBAR_HEIGHT = 70;

    const handleCustomFitView = useCallback(() => {
        const flowContainer = document.querySelector(".flow-container");
        if (!flowContainer) return;

        fitView({
            padding: 0.2,
            minZoom: 0.5,
            maxZoom: 2,
            duration: 200,
            offset: { x: 0, y: -NAVBAR_HEIGHT / 2 },
        });
    }, [fitView, NAVBAR_HEIGHT]);

    useEffect(() => {
        const handleFitViewClick = (e) => {
            const button = e.target.closest("button");
            if (
                button &&
                (button.getAttribute("title")?.includes("fit") ||
                    button.getAttribute("aria-label")?.includes("fit"))
            ) {
                e.preventDefault();
                e.stopPropagation();
                handleCustomFitView();
            }
        };

        document.addEventListener("click", handleFitViewClick, true);
        return () => {
            document.removeEventListener("click", handleFitViewClick, true);
        };
    }, [handleCustomFitView]);

    const onNodesChange = useCallback(
        (changes) =>
            setNodes((nodesSnapshot) =>
                applyNodeChanges(changes, nodesSnapshot)
            ),
        []
    );
    const onEdgesChange = useCallback(
        (changes) =>
            setEdges((edgesSnapshot) =>
                applyEdgeChanges(changes, edgesSnapshot)
            ),
        []
    );
    const onConnect = useCallback((params) => {
        const newEdge = {
            ...params,
            id: `${params.source}-${params.sourceHandle}-${params.target}-${params.targetHandle}`,
            type: "smoothstep",
            label: "1:N",
            labelStyle: { fill: "#6b7280", fontSize: 11, fontWeight: 500 },
            labelBgStyle: {
                fill: "#ffffff",
                stroke: "#e5e7eb",
                strokeWidth: 1,
                rx: 4,
            },
            style: { strokeWidth: 2, stroke: "#cbd5e1" },
            markerEnd: { type: "arrowclosed" },
            animated: false,
        };
        setEdges((edgesSnapshot) => addEdge(newEdge, edgesSnapshot));
    }, []);

    const handleNodeClick = useCallback((event, node) => {
        event.stopPropagation();

        // Calculate position for chat window (relative to screen)
        const buttonRect = event.currentTarget.getBoundingClientRect();
        const position = {
            x: buttonRect.right + 5,
            y: buttonRect.top,
        };

        setSelectedTable({ id: node.id, data: node.data, position });
    }, []);

    const closeChat = useCallback(() => {
        setSelectedTable(null);
    }, []);

    const CustomNode = ({ id, data, selected }) => {
        const getNodeId = (fieldName) => `${id}-${fieldName}`;
        const isSkeleton = data.skeleton;

        return (
            <div
                className={`table-node-content ${selected ? "selected" : ""} ${
                    isSkeleton ? "skeleton-node" : ""
                }`}
            >
                <div
                    className={`table-header ${
                        isSkeleton ? "skeleton-header" : ""
                    }`}
                >
                    {isSkeleton ? (
                        <div className="skeleton-box skeleton-title"></div>
                    ) : (
                        <>
                            <span className="table-icon">
                                <Table size={16} />
                            </span>
                            <span className="table-title">{data.label}</span>
                            <button
                                className="sparkle-btn"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleNodeClick(e, { id, data });
                                }}
                                title="Ask SQL Agent"
                            >
                                <Sparkles size={14} />
                            </button>
                        </>
                    )}
                </div>
                <div className="table-fields">
                    {data.fields.map((field, idx) => (
                        <div key={idx} className="field-row">
                            {!isSkeleton && (
                                <>
                                    {/* Target handle for incoming connections (left side) */}
                                    <Handle
                                        id={getNodeId(field.name)}
                                        type="target"
                                        position={Position.Left}
                                        style={{
                                            background: field.fk
                                                ? "#10b981"
                                                : field.pk
                                                ? "#f59e0b"
                                                : "#6b7280",
                                            border: "2px solid white",
                                            width: 8,
                                            height: 8,
                                        }}
                                        className={`handle-field ${
                                            field.pk ? "handle-pk" : ""
                                        } ${field.fk ? "handle-fk" : ""}`}
                                    />
                                </>
                            )}
                            {isSkeleton ? (
                                <>
                                    <div className="skeleton-box skeleton-field-name"></div>
                                    <div className="skeleton-box skeleton-field-type"></div>
                                </>
                            ) : (
                                <>
                                    <span
                                        className={`field-name ${
                                            field.pk ? "primary-key" : ""
                                        }`}
                                    >
                                        {field.name}
                                    </span>
                                    <div className="field-type-container">
                                        {field.pk && (
                                            <Key
                                                size={12}
                                                className="key-icon"
                                            />
                                        )}
                                        <span className="field-type">
                                            {field.type}
                                        </span>
                                    </div>
                                </>
                            )}
                            {!isSkeleton && (
                                <>
                                    {/* Source handle for outgoing connections (right side) */}
                                    <Handle
                                        id={getNodeId(field.name)}
                                        type="source"
                                        position={Position.Right}
                                        style={{
                                            background: field.fk
                                                ? "#10b981"
                                                : field.pk
                                                ? "#f59e0b"
                                                : "#6b7280",
                                            border: "2px solid white",
                                            width: 8,
                                            height: 8,
                                        }}
                                        className={`handle-field ${
                                            field.pk ? "handle-pk" : ""
                                        } ${field.fk ? "handle-fk" : ""}`}
                                    />
                                </>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        );
    };

    // Map ERSchema from backend into nodes and edges
    const mapSchemaToGraph = (er) => {
        const newNodes = er.tables.map((t, idx) => {
            const x = 100 + (idx % 4) * 300;
            const y = 50 + Math.floor(idx / 4) * 200;
            return {
                id: t.name,
                position: { x, y },
                data: {
                    label: t.name,
                    fields: t.columns.map((c) => ({
                        name: c.name,
                        type: c.type || "unknown",
                        pk: !!c.primary_key,
                        fk: !!t.foreign_keys.find((fk) => fk.column === c.name),
                    })),
                },
                className: "table-node",
            };
        });

        const newEdges = [];
        // Create edges from relationships if provided
        if (er.relationships && Array.isArray(er.relationships)) {
            er.relationships.forEach((r) => {
                const id = `${r.from_table}.${r.from_column}-${r.to_table}.${r.to_column}`;
                newEdges.push({
                    id,
                    source: r.from_table,
                    sourceHandle: `${r.from_table}-${r.from_column}`,
                    target: r.to_table,
                    targetHandle: `${r.to_table}-${r.to_column}`,
                    type: "smoothstep",
                    label: r.type || "1:N",
                    labelStyle: {
                        fill: "#6b7280",
                        fontSize: 11,
                        fontWeight: 500,
                    },
                    labelBgStyle: {
                        fill: "#ffffff",
                        stroke: "#e5e7eb",
                        strokeWidth: 1,
                        rx: 4,
                    },
                    style: { strokeWidth: 2, stroke: "#cbd5e1" },
                    markerEnd: { type: "arrowclosed" },
                    animated: false,
                });
            });
        }

        return { newNodes, newEdges };
    };

    const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

    // New: Direct REST endpoint for ER diagram (fast, deterministic)
    const fetchERDiagramApi = async () => {
        const res = await fetch(`${API_BASE}/er-diagram`, {
            method: "GET",
            headers: { "Content-Type": "application/json" },
        });
        if (!res.ok) {
            const text = await res.text();
            throw new Error(text || `HTTP ${res.status}`);
        }
        return res.json();
    };

    const {
        data: schemaData,
        isLoading,
        isError,
        error,
        refetch,
    } = useQuery({
        queryKey: ["er-diagram"],
        queryFn: fetchERDiagramApi, // Use the new direct endpoint
        staleTime: 1000 * 60 * 60,
        cacheTime: 1000 * 60 * 60 * 24, // keep for an hour+; adjust as needed
    });

    const layoutNodes = (nodes, edges) => {
        const nodeWidth = 320;
        const nodeHeight = 250;
        const horizontalGap = 80;
        const verticalGap = 150;
        const minDistance = Math.sqrt(
            Math.pow(nodeWidth + horizontalGap, 2) +
                Math.pow(nodeHeight + verticalGap, 2)
        );

        const resolveCollisions = (list) => {
            const result = list.map((node) => ({
                ...node,
                position: { ...node.position },
                velocity: { x: 0, y: 0 },
            }));

            const edgeMap = new Map();
            edges.forEach((edge) => {
                if (!edgeMap.has(edge.source)) edgeMap.set(edge.source, []);
                if (!edgeMap.has(edge.target)) edgeMap.set(edge.target, []);
                edgeMap.get(edge.source).push(edge.target);
                edgeMap.get(edge.target).push(edge.source);
            });

            const temperature = { value: 1.0 };
            const cooling = 0.95;
            const iterations = 150;

            for (let iter = 0; iter < iterations; iter += 1) {
                result.forEach((node) => {
                    node.velocity = { x: 0, y: 0 };
                });

                for (let i = 0; i < result.length; i += 1) {
                    for (let j = i + 1; j < result.length; j += 1) {
                        const first = result[i];
                        const second = result[j];
                        const dx = second.position.x - first.position.x;
                        const dy = second.position.y - first.position.y;
                        const distance = Math.sqrt(dx * dx + dy * dy) || 1;

                        const isConnected = edgeMap
                            .get(first.id)
                            ?.includes(second.id);

                        const overlapX =
                            nodeWidth + horizontalGap - Math.abs(dx);
                        const overlapY =
                            nodeHeight + verticalGap - Math.abs(dy);

                        if (overlapX > 0 && overlapY > 0) {
                            const repulsionStrength =
                                (overlapX + overlapY) * 0.5;
                            const fx = (dx / distance) * repulsionStrength;
                            const fy = (dy / distance) * repulsionStrength;

                            first.velocity.x -= fx;
                            first.velocity.y -= fy;
                            second.velocity.x += fx;
                            second.velocity.y += fy;
                        } else if (distance < minDistance * 1.5) {
                            const repulsion =
                                (minDistance * 1.5 - distance) / distance;
                            const fx = (dx / distance) * repulsion * 0.3;
                            const fy = (dy / distance) * repulsion * 0.3;

                            first.velocity.x -= fx;
                            first.velocity.y -= fy;
                            second.velocity.x += fx;
                            second.velocity.y += fy;
                        }

                        if (isConnected) {
                            const idealDistance = nodeWidth + horizontalGap * 2;
                            const springForce =
                                (distance - idealDistance) * 0.02;
                            const fx = (dx / distance) * springForce;
                            const fy = (dy / distance) * springForce;

                            first.velocity.x += fx;
                            first.velocity.y += fy;
                            second.velocity.x -= fx;
                            second.velocity.y -= fy;
                        }
                    }
                }

                let maxVelocity = 0;
                result.forEach((node) => {
                    const velocityMag = Math.sqrt(
                        node.velocity.x ** 2 + node.velocity.y ** 2
                    );
                    if (velocityMag > maxVelocity) maxVelocity = velocityMag;

                    const damping = 0.8;
                    node.position.x +=
                        node.velocity.x * temperature.value * damping;
                    node.position.y +=
                        node.velocity.y * temperature.value * damping;

                    node.position.x = Math.max(50, node.position.x);
                    node.position.y = Math.max(50, node.position.y);
                });

                temperature.value *= cooling;

                if (maxVelocity < 0.5 && iter > 50) {
                    break;
                }
            }

            return result.map(({ velocity, ...node }) => node);
        };

        const adjacency = new Map();
        const nodeDegree = new Map();
        nodes.forEach((n) => {
            adjacency.set(n.id, new Set());
            nodeDegree.set(n.id, 0);
        });

        edges.forEach((edge) => {
            adjacency.get(edge.source)?.add(edge.target);
            adjacency.get(edge.target)?.add(edge.source);
            nodeDegree.set(edge.source, nodeDegree.get(edge.source) + 1);
            nodeDegree.set(edge.target, nodeDegree.get(edge.target) + 1);
        });

        const visited = new Set();
        const components = [];

        const dfs = (nodeId, component) => {
            if (visited.has(nodeId)) return;
            visited.add(nodeId);
            component.push(nodeId);
            adjacency.get(nodeId)?.forEach((neighbor) => {
                if (!visited.has(neighbor)) {
                    dfs(neighbor, component);
                }
            });
        };

        nodes.forEach((node) => {
            if (!visited.has(node.id)) {
                const component = [];
                dfs(node.id, component);
                components.push(component);
            }
        });

        const connectedComponents = components.filter((c) => c.length > 1);
        const isolatedNodes = components.filter((c) => c.length === 1).flat();

        connectedComponents.sort((a, b) => b.length - a.length);

        const positionedNodes = new Map();
        let currentY = 50;

        connectedComponents.forEach((component) => {
            component.sort((a, b) => nodeDegree.get(b) - nodeDegree.get(a));

            const cols = Math.min(
                5,
                Math.max(3, Math.ceil(Math.sqrt(component.length * 1.8)))
            );
            const rows = Math.ceil(component.length / cols);

            const centerCol = Math.floor(cols / 2);
            const hubNodes = component.filter((id) => nodeDegree.get(id) >= 2);
            const leafNodes = component.filter((id) => nodeDegree.get(id) < 2);

            let idx = 0;

            hubNodes.forEach((nodeId) => {
                const col =
                    centerCol +
                    (idx % 2 === 0 ? Math.floor(idx / 2) : -Math.ceil(idx / 2));
                const row = Math.floor(idx / cols);
                positionedNodes.set(nodeId, {
                    x: 50 + col * (nodeWidth + horizontalGap),
                    y: currentY + row * (nodeHeight + verticalGap),
                });
                idx++;
            });

            leafNodes.forEach((nodeId) => {
                const col = idx % cols;
                const row = Math.floor(idx / cols);
                positionedNodes.set(nodeId, {
                    x: 50 + col * (nodeWidth + horizontalGap),
                    y: currentY + row * (nodeHeight + verticalGap),
                });
                idx++;
            });

            const componentHeight = rows * (nodeHeight + verticalGap);
            currentY += componentHeight + verticalGap * 1.5;
        });

        if (isolatedNodes.length > 0) {
            let maxX = 50;
            positionedNodes.forEach((position) => {
                if (position.x > maxX) {
                    maxX = position.x;
                }
            });
            const baseX =
                positionedNodes.size > 0
                    ? maxX + nodeWidth + horizontalGap * 2
                    : 50;
            const baseY = 50;
            const isolatedCols = Math.min(
                3,
                Math.max(2, Math.ceil(Math.sqrt(isolatedNodes.length)))
            );

            isolatedNodes.forEach((nodeId, idx) => {
                const col = idx % isolatedCols;
                const row = Math.floor(idx / isolatedCols);
                positionedNodes.set(nodeId, {
                    x: baseX + col * (nodeWidth + horizontalGap),
                    y: baseY + row * (nodeHeight + verticalGap),
                });
            });
        }

        const appliedPositions = nodes.map((node) => ({
            ...node,
            position: positionedNodes.get(node.id) || { x: 100, y: 100 },
        }));
        return resolveCollisions(appliedPositions);
    };

    useEffect(() => {
        if (schemaData) {
            // If backend returned GraphSchema nodes/edges, use them directly
            if (schemaData.nodes && Array.isArray(schemaData.nodes)) {
                // transform nodes to the format expected by ReactFlow
                const nodesFromServer = schemaData.nodes.map((n) => ({
                    id: n.id,
                    position: n.position || { x: 100, y: 100 },
                    data: n.data || { label: n.id, fields: [] },
                    className: n.className || "table-node",
                }));

                const edgesFromServer = (schemaData.edges || []).map((e) => ({
                    id: e.id,
                    source: e.source,
                    sourceHandle: e.sourceHandle,
                    target: e.target,
                    targetHandle: e.targetHandle,
                    label: e.label || "1:N",
                    type: e.type || "smoothstep",
                    labelStyle: {
                        fill: "#6b7280",
                        fontSize: 11,
                        fontWeight: 500,
                    },
                    labelBgStyle: {
                        fill: "#ffffff",
                        stroke: "#e5e7eb",
                        strokeWidth: 1,
                        rx: 4,
                    },
                    style: { strokeWidth: 2, stroke: "#cbd5e1" },
                    markerEnd: { type: "arrowclosed" },
                    animated: false,
                }));

                // Apply smart layout to prevent overlapping
                const layoutedNodes = layoutNodes(
                    nodesFromServer,
                    edgesFromServer
                );

                setNodes(layoutedNodes);
                setEdges(edgesFromServer);
            } else {
                const { newNodes, newEdges } = mapSchemaToGraph(schemaData);
                const layoutedNodes = layoutNodes(newNodes, newEdges);
                setNodes(layoutedNodes);
                setEdges(newEdges);
            }
            setTimeout(() => handleCustomFitView(), 100);
        }
        if (isError) {
            setSchemaError(error?.message ?? "Error fetching schema");
        }
    }, [schemaData, isError, error, handleCustomFitView]);

    const nodeTypes = {
        default: CustomNode,
    };

    return (
        <main className="flow-container">
            <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                nodeTypes={nodeTypes}
                fitView
                defaultViewport={{ x: 0, y: 0, zoom: 1 }}
                onPaneClick={closeChat}
            >
                <Controls position="bottom-left" />
                <MiniMap
                    position="bottom-right"
                    nodeColor={(node) => {
                        if (node.className?.includes("table-teal"))
                            return "#1abc9c";
                        if (node.className?.includes("table-orange"))
                            return "#e67e22";
                        if (node.className?.includes("table-purple"))
                            return "#9b59b6";
                        if (node.className?.includes("table-blue"))
                            return "#3498db";
                        return "#95a5a6";
                    }}
                    className="minimap"
                />
            </ReactFlow>

            {selectedTable && (
                <TableChat
                    table={selectedTable}
                    position={selectedTable.position}
                    onClose={closeChat}
                />
            )}
        </main>
    );
}

// Wrapper component with ReactFlowProvider
export default function ERDiagram({ onLoadSchema, isLoading }) {
    return (
        <ReactFlowProvider>
            <ERDiagramContent onLoadSchema={onLoadSchema} isLoadingProp={isLoading} />
        </ReactFlowProvider>
    );
}
