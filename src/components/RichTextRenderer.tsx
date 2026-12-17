import React from 'react';
import { HighlightItem } from '../types';

interface RichTextRendererProps {
  text: string;
  currentTopic: string;
  allTopics: string[];
  highlights: HighlightItem[];
  sourceFilter?: 'study' | 'scripture';
  enableCrossLinks?: boolean;
  onCrossLinkClick?: (topic: string) => void;
  onHighlightClick?: (hl: HighlightItem) => void;
}

interface TextSegment {
  text: string;
  highlight?: HighlightItem;
  crossTopic?: string;
}

export const RichTextRenderer: React.FC<RichTextRendererProps> = ({
  text,
  currentTopic,
  allTopics,
  highlights,
  sourceFilter,
  enableCrossLinks = true,
  onCrossLinkClick,
  onHighlightClick,
}) => {
  const relevantHighlights = React.useMemo(() => {
    const filtered = sourceFilter
      ? highlights.filter((h) => h.source === sourceFilter)
      : highlights;
    return [...filtered].sort((a, b) => b.text.length - a.text.length);
  }, [highlights, sourceFilter]);

  const crossLinkTerms = React.useMemo(() => {
    if (!enableCrossLinks) return [];
    const termMap: { term: string; target: string }[] = [];
    for (const t of allTopics) {
      if (t === currentTopic) continue;
      // Add full topic name and clean root aliases (length >= 2)
      const aliases = new Set<string>();
      aliases.add(t);
      const noParen = t.replace(/\s*\([^)]*\)\s*/g, '').trim();
      if (noParen.length >= 2) aliases.add(noParen);
      t.split(',')
        .map((p) => p.replace(/\s*\([^)]*\)\s*/g, '').trim())
        .filter((p) => p.length >= 2)
        .forEach((p) => aliases.add(p));

      for (const alias of aliases) {
        if (alias.length >= 2) {
          termMap.push({ term: alias, target: t });
        }
      }
    }
    termMap.sort((a, b) => b.term.length - a.term.length);
    return termMap;
  }, [allTopics, currentTopic, enableCrossLinks]);

  const segments = React.useMemo(() => {
    // 1. Apply highlights first on plain text
    let nodes: TextSegment[] = [{ text }];

    for (const hl of relevantHighlights) {
      if (!hl.text || hl.text.length < 2) continue;
      const nextNodes: TextSegment[] = [];
      for (const node of nodes) {
        if (node.highlight) {
          nextNodes.push(node);
          continue;
        }
        const idx = node.text.indexOf(hl.text);
        if (idx === -1) {
          nextNodes.push(node);
          continue;
        }
        if (idx > 0) {
          nextNodes.push({ text: node.text.slice(0, idx) });
        }
        nextNodes.push({ text: hl.text, highlight: hl });
        if (idx + hl.text.length < node.text.length) {
          nextNodes.push({ text: node.text.slice(idx + hl.text.length) });
        }
      }
      nodes = nextNodes;
    }

    // 2. Apply cross-topic links on non-highlighted segments (max 1 link per target per block to keep reading clean)
    if (crossLinkTerms.length > 0) {
      const linkedTargets = new Set<string>();
      for (const { term, target } of crossLinkTerms) {
        if (linkedTargets.has(target)) continue;
        const nextNodes: TextSegment[] = [];
        let matchedThisTerm = false;

        for (const node of nodes) {
          if (matchedThisTerm || node.highlight || node.crossTopic) {
            nextNodes.push(node);
            continue;
          }
          const idx = node.text.indexOf(term);
          if (idx === -1) {
            nextNodes.push(node);
            continue;
          }
          // Avoid splitting inside another Korean word if followed immediately by hangul syllable
          const beforeChar = idx > 0 ? node.text[idx - 1] : ' ';
          const isBoundaryBefore = !/[가-힣A-Za-z0-9]/.test(beforeChar);
          if (!isBoundaryBefore) {
            nextNodes.push(node);
            continue;
          }

          matchedThisTerm = true;
          linkedTargets.add(target);
          if (idx > 0) {
            nextNodes.push({ text: node.text.slice(0, idx) });
          }
          nextNodes.push({ text: term, crossTopic: target });
          if (idx + term.length < node.text.length) {
            nextNodes.push({ text: node.text.slice(idx + term.length) });
          }
        }
        nodes = nextNodes;
      }
    }

    return nodes;
  }, [text, relevantHighlights, crossLinkTerms]);

  return (
    <>
      {segments.map((seg, i) => {
        if (seg.highlight) {
          const hl = seg.highlight;
          return (
            <mark
              key={`hl-${i}-${hl.id}`}
              className={`hl-mark hl-${hl.color}`}
              data-hl-id={hl.id}
              title="클릭하여 형광펜 삭제 여부 확인"
              onClick={(e) => {
                e.stopPropagation();
                onHighlightClick?.(hl);
              }}
            >
              {seg.text}
            </mark>
          );
        }
        if (seg.crossTopic) {
          const target = seg.crossTopic;
          return (
            <span
              key={`link-${i}-${target}`}
              className="topic-cross-link"
              title={`연관 표제어 '${target}' 연구 및 통찰 원문 보기`}
              onClick={(e) => {
                e.stopPropagation();
                onCrossLinkClick?.(target);
              }}
            >
              {seg.text}
            </span>
          );
        }
        return <React.Fragment key={`txt-${i}`}>{seg.text}</React.Fragment>;
      })}
    </>
  );
};
