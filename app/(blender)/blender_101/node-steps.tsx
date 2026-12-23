"use client";
import { useEffect, useId, useRef, useState } from "react";
import { inline } from "./inline-text";
import type { NodeModel } from "./lessons/types";
import graphs from "./node-graphs.json";
import { nodeModels } from "./node-models";
import Sprite from "./sprite";

type Input = [name: string, type: string, value: number | string | null];
type GraphNode = {
  id: string; label: string; kind: string; x: number; y: number;
  outs: [name: string, type: string][]; ins: Input[];
  ramp?: [position: number, color: string][]; image?: [file: string, colorSpace: string];
};
type Link = [from: string, output: string, to: string, input: string];
type Graph = { nodes: GraphNode[]; links: Link[] };

// Өнгө нь Blender-ийн анхны (Dark) загвартай ижил утгатай.
const headers: Record<string, string> = { texture: "#79461d", converter: "#246283", vector: "#3c3c83", shader: "#2b652b", output: "#7a2f3c" };
const sockets: Record<string, string> = { SHADER: "#63c763", RGBA: "#c7c729", VALUE: "#a1a1a1", VECTOR: "#6363c7" };
const widths: Record<string, number> = { texture: 176, converter: 206, vector: 186, shader: 204, output: 146 };
const HEAD = 26, ROW = 23;

const extra = (node: GraphNode) => (node.ramp ? 54 : node.image ? ROW * 2 : 0);
const height = (node: GraphNode) => HEAD + (node.outs.length + node.ins.length) * ROW + extra(node) + 8;
const outputY = (node: GraphNode, i: number) => node.y + HEAD + 4 + ROW * (i + 0.5);
const inputY = (node: GraphNode, i: number) => outputY(node, node.outs.length + i) + extra(node);
const linkKey = (link: Link) => link.join("|");

function NodeBox({ node, before }: { node: GraphNode; before?: GraphNode }) {
  const gradient = useId();
  const width = widths[node.kind];
  const rampY = outputY(node, node.outs.length) - ROW / 2 + 4;
  const rampChanged = before && JSON.stringify(before.ramp) !== JSON.stringify(node.ramp);
  return (
    <g>
      <rect x={node.x} y={node.y} width={width} height={height(node)} rx="6" fill="#303030" />
      <path d={`M${node.x} ${node.y + HEAD}v${-HEAD + 6}q0-6 6-6h${width - 12}q6 0 6 6v${HEAD - 6}z`} fill={headers[node.kind]} />
      <rect x={node.x} y={node.y} width={width} height={height(node)} rx="6" className={before ? "node-edge" : "node-edge is-new"} />
      <text x={node.x + 10} y={node.y + 18} fontWeight="650">{node.label}</text>
      {node.outs.map(([name, type], i) => (
        <g key={name}>
          <text x={node.x + width - 12} y={outputY(node, i) + 4.5} textAnchor="end">{name}</text>
          <circle cx={node.x + width} cy={outputY(node, i)} r="5" fill={sockets[type]} />
        </g>
      ))}
      {node.ramp && (
        <g>
          <linearGradient id={gradient}>
            {node.ramp.map(([position, color]) => <stop key={position} offset={position} stopColor={color} />)}
          </linearGradient>
          <rect x={node.x + 12} y={rampY} width={width - 24} height="22" rx="3" fill={`url(#${gradient})`} className={rampChanged ? "is-new" : undefined} />
          {node.ramp.map(([position, color]) => {
            const x = node.x + 12 + (width - 24) * position;
            return <path key={position} d={`M${x} ${rampY + 18}l6 7v11h-12v-11z`} fill={color} stroke="#fff" strokeWidth="1.5" />;
          })}
        </g>
      )}
      {node.image?.map((text, i) => (
        <g key={text}>
          <rect x={node.x + 10} y={outputY(node, node.outs.length + i) - 9.5} width={width - 20} height="19" rx="4" fill="#1d1d1d" />
          <text x={node.x + 17} y={outputY(node, node.outs.length + i) + 4.5}>{text}</text>
        </g>
      ))}
      {node.ins.map(([name, type, value], i) => {
        const y = inputY(node, i);
        const old = before?.ins.find((input) => input[0] === name)?.[2];
        const changed = before && value !== null && old !== value;
        return (
          <g key={name}>
            {value !== null && type === "VALUE" && <rect x={node.x + 10} y={y - 9.5} width={width - 20} height="19" rx="4" fill="#545454" className={changed ? "is-new" : undefined} />}
            <text x={node.x + 17} y={y + 4.5}>{name}</text>
            {value !== null && (type === "RGBA"
              ? <rect x={node.x + width - 58} y={y - 9} width="46" height="18" rx="4" fill={String(value)} stroke="#6a6a6a" className={changed ? "is-new" : undefined} />
              : <text x={node.x + width - 17} y={y + 4.5} textAnchor="end">{value}</text>)}
            <circle cx={node.x} cy={y} r="5" fill={sockets[type]} />
          </g>
        );
      })}
    </g>
  );
}

export default function NodeSteps({ name }: { name: NodeModel }) {
  const { label, steps } = nodeModels[name];
  const list = graphs[name] as unknown as Graph[];
  const [active, setActive] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const { nodes, links } = list[active];
  // Эхний алхамд харьцуулах юмгүй тул юуг ч тодруулахгүй.
  const previous = list[Math.max(0, active - 1)];
  const all = list.flatMap((graph) => graph.nodes);
  const width = Math.max(...all.map((node) => node.x + widths[node.kind])) + 20;
  const tall = Math.max(...all.map((node) => node.y + height(node))) + 20;
  const find = (id: string) => nodes.find((node) => node.id === id)!;
  const known = new Set(previous.links.map(linkKey));

  // Нарийн дэлгэц дээр схем хажуу тийш гүйдэг тул шинэ node-ийг харагдах хэсэгт авчирна.
  useEffect(() => {
    const box = scroller.current!;
    const fresh = nodes.filter((node) => !previous.nodes.some((old) => old.id === node.id));
    if (box.scrollWidth <= box.clientWidth || !fresh.length) return;
    const left = Math.min(...fresh.map((node) => node.x)) - 20;
    box.scrollTo({ left: (left / width) * box.scrollWidth, behavior: "smooth" });
  }, [nodes, previous, width]);

  return (
    <div className="nodes">
      <div className="nodes-graph" ref={scroller} tabIndex={0} role="group" aria-label={`${label}: node-ийн схем`}>
        <svg
          viewBox={`0 0 ${width} ${tall}`} style={{ maxWidth: width, minWidth: width * 0.82 }} role="img"
          aria-label={links.map(([from, output, to, input]) => `${find(from).label} ${output} гаралт ${find(to).label} ${input} оролттой холбоотой`).join(". ")}
        >
          {links.map((link) => {
            const [from, output, to, input] = link;
            const a = find(from), b = find(to);
            const out = a.outs.findIndex((socket) => socket[0] === output);
            const x1 = a.x + widths[a.kind], y1 = outputY(a, out);
            const x2 = b.x, y2 = inputY(b, b.ins.findIndex((socket) => socket[0] === input));
            const bend = (x2 - x1) / 2, gap = a.y - 16;
            // Баруунаас зүүн тийш буцах шугам хоёр node-ийн хоорондох зайгаар явна.
            const path = x2 > x1
              ? `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`
              : `M${x1} ${y1}C${x1 + 34} ${y1} ${x1 + 34} ${gap} ${x1 - 16} ${gap}H${x2 + 16}C${x2 - 34} ${gap} ${x2 - 34} ${y2} ${x2} ${y2}`;
            return (
              <g key={linkKey(link)} fill="none">
                {!known.has(linkKey(link)) && <path d={path} className="link-new" />}
                <path d={path} stroke={sockets[a.outs[out][1]]} strokeWidth="2.5" />
              </g>
            );
          })}
          {nodes.map((node) => <NodeBox key={node.id} node={node} before={previous.nodes.find((old) => old.id === node.id)} />)}
        </svg>
      </div>
      <div className="steps">
        <div className="steps-view">
          <Sprite src={`/assets/blender_101/node-${name}.webp`} columns={list.length} column={active} label={`${label}: ${active + 1}-р алхмын рендер`} />
          <div className="steps-tools">
            <button type="button" disabled={active === 0} onClick={() => setActive(active - 1)}>Өмнөх</button>
            <span role="status">{active + 1} / {steps.length}</span>
            <button type="button" className="primary" disabled={active === steps.length - 1} onClick={() => setActive(active + 1)}>Дараах</button>
          </div>
        </div>
        <ol className="steps-list">
          {steps.map((text, i) => (
            <li key={i} aria-current={i === active ? "step" : undefined} onClick={() => setActive(i)}>{inline(text)}</li>
          ))}
        </ol>
      </div>
    </div>
  );
}
