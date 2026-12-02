"use client";

import { BaseEdge, getBezierPath, type EdgeProps } from "reactflow";

/** Keep the connection handle outside the card, while the wire meets its side. */
function CanvasWire({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, ...edge }: EdgeProps) {
  const portOffset = 36;
  const [path] = getBezierPath({ sourceX: sourceX - portOffset, sourceY, targetX: targetX + portOffset, targetY, sourcePosition, targetPosition });
  return <BaseEdge id={edge.id} path={path} style={edge.style} markerEnd={edge.markerEnd} markerStart={edge.markerStart} interactionWidth={edge.interactionWidth} />;
}

export const CANVAS_EDGE_TYPES = { canvas: CanvasWire };
