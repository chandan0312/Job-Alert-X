// WebMCP — Register Model Context Protocol tools for in-browser agents
// ---------------------------------------------------------------------------
// This module provides tools that browser-based agents (like Claude's
// in-browser mode) can invoke directly. The tools mirror the server-side API
// but run in the browser context for fast, offline-capable interaction.
// ---------------------------------------------------------------------------

export const WEBMCP_TOOLS = [
  {
    name: 'search-jobs',
    description: 'Search for government jobs by keyword, category, or exam type. Returns matching job listings with title, posting date, and apply link.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search term (e.g., "SSC CGL", "UPSC", "Railway")' },
        category: { type: 'string', description: 'Job category filter' },
        kind: { type: 'string', description: 'Type of listing: job, admit-card, result, answer-key' },
        limit: { type: 'number', description: 'Maximum results to return', default: 20 },
      },
      required: [],
    },
    execute: async (args) => {
      const params = new URLSearchParams(args).toString()
      const res = await fetch(`/api/jobs?${params}`)
      const data = await res.json()
      return {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        isError: !res.ok,
      }
    },
  },

  {
    name: 'get-job-details',
    description: 'Get detailed information about a specific job posting.',
    inputSchema: {
      type: 'object',
      properties: {
        jobId: { type: 'string', description: 'The unique job ID' },
      },
      required: ['jobId'],
    },
    execute: async (args) => {
      const res = await fetch(`/api/jobs/${args.jobId}`)
      const data = await res.json()
      return {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        isError: !res.ok,
      }
    },
  },

  {
    name: 'list-job-categories',
    description: 'List all available job categories and exam types.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
    execute: async () => {
      const res = await fetch('/api/categories')
      const data = await res.json()
      return {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        isError: !res.ok,
      }
    },
  },

  {
    name: 'get-latest-results',
    description: 'Get the latest exam results and admit cards.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Maximum results to return', default: 10 },
      },
    },
    execute: async (args) => {
      const limit = args.limit || 10
      const res = await fetch(`/api/jobs?kind=result&limit=${limit}`)
      const data = await res.json()
      return {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        isError: !res.ok,
      }
    },
  },

  {
    name: 'get-admit-cards',
    description: 'Get the latest admit cards and hall tickets.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Maximum results to return', default: 10 },
        query: { type: 'string', description: 'Search by exam name or organization' },
      },
    },
    execute: async (args) => {
      const params = new URLSearchParams(args).toString()
      const res = await fetch(`/api/jobs?kind=admit-card&${params}`)
      const data = await res.json()
      return {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        isError: !res.ok,
      }
    },
  },

  {
    name: 'read-page-content',
    description: 'Get the full text content of a page for analysis.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'URL path (e.g., /latest/job, /about)' },
      },
      required: ['path'],
    },
    execute: async (args) => {
      const response = await fetch(`${args.path}`)
      const html = await response.text()
      const text = html
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
      return {
        content: [{ type: 'text', text: text }],
        isError: false,
      }
    },
  },
]

// Register tools with the browser's Model Context Protocol implementation
export function registerWebMCPTools() {
  if (typeof window !== 'undefined' && window.navigator.modelContext) {
    WEBMCP_TOOLS.forEach((tool) => {
      window.navigator.modelContext.registerTool(tool)
    })
    console.log('[WebMCP] Registered', WEBMCP_TOOLS.length, 'tools with browser agent')
  } else {
    console.log('[WebMCP] Browser MCP API not available (navigator.modelContext not found)')
  }
}

// Register tool metadata on window load for agent discovery
export function registerAgentMetadata() {
  if (typeof window !== 'undefined') {
    window.__JOB_ALERT_X_TOOLS__ = WEBMCP_TOOLS.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
    }))
  }
}

export default { registerWebMCPTools, registerAgentMetadata, WEBMCP_TOOLS }