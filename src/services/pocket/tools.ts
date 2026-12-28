import {buildChunks, kindLabel, searchChunks} from './documents';
import type {PocketTool} from './types';
import type {PocketDocument} from './types';

/**
 * Built-in, fully local tools available to POCKET agents. They only read app
 * data (documents and the local clock); none of them use the network.
 */

export const BUILTIN_TOOLS: PocketTool[] = [
  {
    name: 'list_documents',
    title: 'Documenten lijsten',
    description:
      'List imported documents, transcripts and generated files with their kind and size.',
    parameters: {type: 'object', properties: {}},
    source: 'builtin',
    risk: 'read',
    enabled: true,
  },
  {
    name: 'search_documents',
    title: 'Documenten doorzoeken',
    description:
      'Search text in all local documents and return the best matching excerpts with file names.',
    parameters: {
      type: 'object',
      properties: {
        query: {type: 'string', description: 'Search terms.'},
        max_results: {
          type: 'integer',
          description: 'Maximum number of excerpts (1-10).',
        },
      },
      required: ['query'],
    },
    source: 'builtin',
    risk: 'read',
    enabled: true,
  },
  {
    name: 'read_document',
    title: 'Document lezen',
    description:
      'Read the extracted text of one local document by id or file name (first part, max 8000 characters).',
    parameters: {
      type: 'object',
      properties: {
        document: {type: 'string', description: 'Document id or name.'},
      },
      required: ['document'],
    },
    source: 'builtin',
    risk: 'read',
    enabled: true,
  },
  {
    name: 'current_datetime',
    title: 'Datum en tijd',
    description: 'Get the current local date and time of the device.',
    parameters: {type: 'object', properties: {}},
    source: 'builtin',
    risk: 'read',
    enabled: true,
  },
];

export const BUILTIN_TOOL_NAMES = BUILTIN_TOOLS.map(tool => tool.name);

export interface BuiltinToolDeps {
  documents: PocketDocument[];
  now?: number;
}

function findDocument(
  documents: PocketDocument[],
  key: string,
): PocketDocument | undefined {
  const needle = key.trim().toLowerCase();
  return (
    documents.find(doc => doc.id === key.trim()) ||
    documents.find(doc => doc.name.toLowerCase() === needle) ||
    documents.find(doc => doc.name.toLowerCase().includes(needle))
  );
}

export function executeBuiltinTool(
  name: string,
  args: Record<string, any>,
  deps: BuiltinToolDeps,
): string {
  switch (name) {
    case 'list_documents': {
      if (deps.documents.length === 0) {
        return 'Er zijn nog geen documenten geïmporteerd.';
      }
      return deps.documents
        .slice(0, 60)
        .map(
          doc =>
            `- ${doc.name} [${kindLabel(doc.kind)}] · ${doc.charCount} tekens · id ${doc.id}${
              doc.text ? '' : ' (geen tekst)'
            }`,
        )
        .join('\n');
    }
    case 'search_documents': {
      const query = typeof args.query === 'string' ? args.query.trim() : '';
      if (!query) {
        throw new Error('Parameter "query" ontbreekt.');
      }
      const limit = Math.max(1, Math.min(10, Number(args.max_results) || 5));
      const chunks = deps.documents.flatMap(doc => buildChunks(doc));
      if (chunks.length === 0) {
        return 'Geen doorzoekbare documenttekst aanwezig.';
      }
      const hits = searchChunks(chunks, query, limit);
      if (hits.length === 0) {
        return `Geen treffers voor "${query}".`;
      }
      return hits
        .map(
          (hit, index) =>
            `[${index + 1}] ${hit.chunk.docName} · fragment ${hit.chunk.index + 1}\n${hit.excerpt}`,
        )
        .join('\n\n');
    }
    case 'read_document': {
      const key = typeof args.document === 'string' ? args.document : '';
      if (!key.trim()) {
        throw new Error('Parameter "document" ontbreekt.');
      }
      const doc = findDocument(deps.documents, key);
      if (!doc) {
        return `Document "${key}" niet gevonden.`;
      }
      if (!doc.text.trim()) {
        return `${doc.name} bevat geen tekst (${kindLabel(doc.kind)}).${
          doc.warning ? ` ${doc.warning}` : ''
        }`;
      }
      const limit = 8000;
      return doc.text.length > limit
        ? `${doc.name} (eerste ${limit} van ${doc.text.length} tekens):\n${doc.text.slice(0, limit)}\n… afgekapt`
        : `${doc.name}:\n${doc.text}`;
    }
    case 'current_datetime': {
      const timestamp = deps.now ?? Date.now();
      let local = '';
      try {
        local = new Date(timestamp).toLocaleString('nl-NL');
      } catch {
        local = '';
      }
      return `Lokale datum/tijd: ${local || new Date(timestamp).toISOString()} (${new Date(
        timestamp,
      ).toISOString()})`;
    }
    default:
      throw new Error(`Onbekende tool: ${name}`);
  }
}

export function toolToSchema(tool: PocketTool) {
  return {
    type: 'function' as const,
    function: {
      name: tool.name,
      description: tool.description || tool.title,
      parameters:
        tool.parameters && typeof tool.parameters === 'object'
          ? tool.parameters
          : {type: 'object', properties: {}},
    },
  };
}
