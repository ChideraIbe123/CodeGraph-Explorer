import { DEFAULT_SYSTEM_PROMPTS } from '../utils/constants';
import { fuzzyScore, pathBasename } from '../utils/helpers';
import type { GraphData, QueryResult } from '../graph/types';
import type { CodexClient } from './CodexClient';
import { traceShortestPath } from './PathTracer';

const QUERY_STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'connected',
  'does',
  'for',
  'how',
  'in',
  'is',
  'of',
  'the',
  'to',
  'what',
  'work',
  'works',
]);

function tokenizeQuery(query: string): string[] {
  const tokens = query.toLowerCase().match(/[a-z0-9._/-]+/g) ?? [];

  return [...new Set(tokens)].filter((token) => {
    if (token.length <= 1) {
      return false;
    }

    if (token.includes('.') || token.includes('/') || token.includes('_') || token.includes('-')) {
      return true;
    }

    return !QUERY_STOP_WORDS.has(token);
  });
}

function scoreCandidate(query: string, candidate: string): number {
  const normalizedCandidate = candidate.toLowerCase();
  const tokens = tokenizeQuery(query);
  let score = fuzzyScore(query, candidate);
  let matchedTokenCount = 0;

  tokens.forEach((token) => {
    if (normalizedCandidate.includes(token)) {
      matchedTokenCount += 1;
      score += 2.5 + token.length / Math.max(normalizedCandidate.length, 1);
      return;
    }

    const tokenScore = fuzzyScore(token, candidate);

    if (tokenScore > 0) {
      matchedTokenCount += 1;
      score += tokenScore * 1.5;
    }
  });

  if (matchedTokenCount > 0) {
    score += matchedTokenCount * 0.75;
  }

  if (tokens.length > 0 && matchedTokenCount === tokens.length) {
    score += 1.5;
  }

  return score;
}

function getExactMatches(graphData: GraphData, query: string): string[] {
  const normalizedQuery = query.trim().toLowerCase();
  const tokens = tokenizeQuery(query);

  if (!normalizedQuery) {
    return [];
  }

  return graphData.nodes
    .filter((node) => {
      const normalizedName = node.name.toLowerCase();
      const normalizedFile = pathBasename(node.filePath).toLowerCase();
      const normalizedPath = node.filePath.toLowerCase();

      if (normalizedName === normalizedQuery || normalizedFile === normalizedQuery || normalizedPath === normalizedQuery) {
        return true;
      }

      return tokens.some((token) =>
        normalizedName === token || normalizedFile === token || normalizedPath.endsWith(token),
      );
    })
    .map((node) => node.id)
    .slice(0, 6);
}

function getLexicalMatches(graphData: GraphData, query: string): string[] {
  const exactMatches = getExactMatches(graphData, query);

  if (exactMatches.length > 0) {
    return exactMatches;
  }

  return [...graphData.nodes]
    .map((node) => ({
      id: node.id,
      score: scoreCandidate(
        query,
        `${node.name} ${pathBasename(node.filePath)} ${node.filePath} ${node.kind}`,
      ),
    }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 6)
    .map((entry) => entry.id);
}

function buildFallbackNarration(
  graphData: GraphData,
  nodeIds: string[],
  options: {
    localOnlyMode: boolean;
  },
): string {
  const names = nodeIds
    .map((nodeId) => graphData.nodes.find((node) => node.id === nodeId))
    .filter((node): node is GraphData['nodes'][number] => Boolean(node))
    .map((node) => `${node.name} in ${pathBasename(node.filePath)}`)
    .slice(0, 6);

  if (names.length === 0) {
    if (options.localOnlyMode) {
      return 'I could not find a matching parsed symbol in the current graph. Right now the app is using local matching only, so it works best with an exact function, class, or file name like `router`, `application.js`, or `chain.ts`.';
    }

    return 'I could not find a confident symbol match in the current graph. Try an exact function, class, or file name so I can anchor the search.';
  }

  if (options.localOnlyMode) {
    return `I used local symbol matching for this question, so these are the closest parsed nodes I found: ${names.join(', ')}. I highlighted them so you can inspect the likely flow and click into the one you want.`;
  }

  return `I found the closest parsed symbols for your question: ${names.join(', ')}. I highlighted that neighborhood so you can inspect the likely flow and drill in from there.`;
}

function safeParseNodeIds(response: string): string[] {
  try {
    const parsed = JSON.parse(response) as { nodeIds?: string[] };
    return parsed.nodeIds ?? [];
  } catch {
    return [];
  }
}

export class QueryEngine {
  private readonly codexClient: CodexClient;

  public constructor(codexClient: CodexClient) {
    this.codexClient = codexClient;
  }

  public async run(graphData: GraphData, question: string): Promise<QueryResult> {
    const hasApiKey = this.codexClient.hasApiKey();
    const fallbackMatches = getLexicalMatches(graphData, question);
    let nodeIds = fallbackMatches;
    let fallbackUsed = true;

    if (getExactMatches(graphData, question).length > 0) {
      fallbackUsed = !hasApiKey;
    }

    if (hasApiKey) {
      try {
        const symbolCatalog = graphData.nodes
          .slice(0, 300)
          .map((node) => `${node.id} | ${node.name} | ${node.kind} | ${node.filePath}`)
          .join('\n');
        const response = await this.codexClient.complete([
          { role: 'system', content: DEFAULT_SYSTEM_PROMPTS.graphQuery },
          {
            role: 'user',
            content: `Question: ${question}\n\nSymbols:\n${symbolCatalog}`,
          },
        ]);
        const parsedNodeIds = safeParseNodeIds(response).filter((nodeId) =>
          graphData.nodes.some((node) => node.id === nodeId),
        );

        if (parsedNodeIds.length > 0) {
          nodeIds = parsedNodeIds;
          fallbackUsed = false;
        }
      } catch {
        fallbackUsed = true;
      }
    }

    const pathNodeIds =
      nodeIds.length >= 2 ? traceShortestPath(graphData, nodeIds[0], nodeIds[1]) : nodeIds.slice(0, 1);

    if (!hasApiKey || fallbackUsed) {
      return {
        explanation: buildFallbackNarration(graphData, nodeIds, {
          localOnlyMode: !hasApiKey,
        }),
        fallbackUsed: true,
        nodeIds,
        pathNodeIds,
      };
    }

    try {
      const context = nodeIds
        .map((nodeId) => graphData.nodes.find((node) => node.id === nodeId))
        .filter(Boolean)
        .map(
          (node) =>
            `- ${node?.name} (${node?.kind}) in ${node?.filePath}\n${node?.sourceSnippet ?? ''}`,
        )
        .join('\n\n');
      const explanation = await this.codexClient.complete([
        { role: 'system', content: DEFAULT_SYSTEM_PROMPTS.pathNarration },
        {
          role: 'user',
          content: `Question: ${question}\n\nRelevant code:\n${context}`,
        },
      ]);

      return {
        explanation,
        fallbackUsed: false,
        nodeIds,
        pathNodeIds,
      };
    } catch {
      return {
        explanation: buildFallbackNarration(graphData, nodeIds, {
          localOnlyMode: !hasApiKey,
        }),
        fallbackUsed: true,
        nodeIds,
        pathNodeIds,
      };
    }
  }
}
