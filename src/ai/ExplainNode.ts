import { DEFAULT_SYSTEM_PROMPTS } from '../utils/constants';
import type { GraphData, GraphNode, NodeExplanationResult } from '../graph/types';
import type { CodexClient } from './CodexClient';

function buildFallbackExplanation(node: GraphNode, graphData: GraphData): string {
  const callers = graphData.edges.filter((edge) => edge.target === node.id).length;
  const callees = graphData.edges.filter((edge) => edge.source === node.id).length;

  return `${node.name} is a ${node.kind} in ${node.filePath}. It spans lines ${node.startLine}-${node.endLine} and looks like a ${node.complexity > 3 ? 'more involved' : 'focused'} piece of the codebase. It currently has ${callers} inbound connection${callers === 1 ? '' : 's'} and ${callees} outbound connection${callees === 1 ? '' : 's'}, which makes it ${callers + callees > 4 ? 'fairly central to the flow' : 'relatively local in scope'}.`;
}

export class ExplainNode {
  private readonly codexClient: CodexClient;

  public constructor(codexClient: CodexClient) {
    this.codexClient = codexClient;
  }

  public async explainNode(
    graphData: GraphData,
    nodeId: string,
    onDelta?: (delta: string) => void,
    signal?: AbortSignal,
  ): Promise<NodeExplanationResult> {
    const node = graphData.nodes.find((candidate) => candidate.id === nodeId);

    if (!node) {
      return {
        explanation: 'This symbol could not be found in the current graph.',
        fallbackUsed: true,
      };
    }

    const callers = graphData.edges
      .filter((edge) => edge.target === node.id)
      .map((edge) => graphData.nodes.find((candidate) => candidate.id === edge.source)?.name)
      .filter(Boolean)
      .slice(0, 6);
    const callees = graphData.edges
      .filter((edge) => edge.source === node.id)
      .map((edge) => graphData.nodes.find((candidate) => candidate.id === edge.target)?.name)
      .filter(Boolean)
      .slice(0, 6);

    if (!this.codexClient.hasApiKey()) {
      return {
        explanation: buildFallbackExplanation(node, graphData),
        fallbackUsed: true,
      };
    }

    try {
      const prompt = `
Node: ${node.name}
Kind: ${node.kind}
File: ${node.filePath}
Lines: ${node.startLine}-${node.endLine}
Callers: ${callers.join(', ') || 'None'}
Callees: ${callees.join(', ') || 'None'}

Source:
${node.sourceSnippet}
`;

      const explanation = onDelta
        ? await this.codexClient.stream(
            [
              { role: 'system', content: DEFAULT_SYSTEM_PROMPTS.nodeExplain },
              { role: 'user', content: prompt },
            ],
            onDelta,
            signal,
          )
        : await this.codexClient.complete([
            { role: 'system', content: DEFAULT_SYSTEM_PROMPTS.nodeExplain },
            { role: 'user', content: prompt },
          ], signal);

      return {
        explanation,
        fallbackUsed: false,
      };
    } catch {
      return {
        explanation: buildFallbackExplanation(node, graphData),
        fallbackUsed: true,
      };
    }
  }
}
