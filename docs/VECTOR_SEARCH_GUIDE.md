# Vector Search with Metadata Filtering

This guide covers the enhanced vector search functionality with metadata filtering support in VeriHire.

## Overview

The vector search system now supports:
- **High-quality semantic embeddings** using OpenAI's `text-embedding-3-small` (1536 dimensions)
- **Metadata filtering** to constrain searches by document attributes
- **Logical operations** for complex filter conditions (AND, OR, NOT)
- **In-memory fallback** when Qdrant is unavailable

## Basic Usage

### Simple Semantic Search

```typescript
import { vectorService } from './services/vector.service';

// Index a document
await vectorService.upsert(
  'doc-123',
  'Python is a powerful programming language for data science',
  { type: 'tutorial', userId: 'user-1', language: 'python' }
);

// Search without filters (returns top 5 matches)
const results = await vectorService.search('python programming', 5);
```

## Metadata Filtering

### Filter Types

#### 1. Exact Match Filter (`must`)
Returns only documents where metadata **exactly matches** specified value.

```typescript
// Find all knowledge base articles
const results = await vectorService.search('machine learning', 10, {
  must: [{ key: 'type', value: 'knowledge_base' }]
});
```

#### 2. Range Filter (numeric metadata)
Returns documents where numeric metadata falls within a range.

```typescript
// Find documents with difficulty level between 2-3
const results = await vectorService.search('advanced topic', 10, {
  must: [{ key: 'difficulty', range: { gte: 2, lte: 3 } }]
});
```

#### 3. Exclusion Filter (`must_not`)
Returns documents where metadata **does NOT match** specified value.

```typescript
// Exclude private documents
const results = await vectorService.search('information', 10, {
  must_not: [{ key: 'access', value: 'private' }]
});
```

#### 4. OR Filter (`should`)
Returns documents matching **at least one** of the specified conditions.

```typescript
// Find frontend OR backend related documents
const results = await vectorService.search('framework', 10, {
  should: [
    { key: 'tag', value: 'frontend' },
    { key: 'tag', value: 'backend' }
  ]
});
```

## Complex Filter Examples

### Multi-tenant Isolation
Ensure users only see their own documents:

```typescript
const userId = 'user-123';
const results = await vectorService.search('resume', 10, {
  must: [{ key: 'userId', value: userId }]
});
```

### Multi-condition Filtering (AND logic)
Filter by multiple attributes simultaneously:

```typescript
const results = await vectorService.search('interview tips', 10, {
  must: [
    { key: 'type', value: 'interview' },
    { key: 'difficulty', range: { gte: 1, lte: 2 } }
  ]
});
```

### Complex Logic (AND + NOT)
Find knowledge base articles that aren't archived:

```typescript
const results = await vectorService.search('python', 10, {
  must: [
    { key: 'type', value: 'knowledge_base' }
  ],
  must_not: [
    { key: 'status', value: 'archived' }
  ]
});
```

### OR with Exclusion
Find documents from specific sources, excluding private ones:

```typescript
const results = await vectorService.search('data science', 10, {
  should: [
    { key: 'source', value: 'github' },
    { key: 'source', value: 'research' }
  ],
  must_not: [
    { key: 'access', value: 'private' }
  ]
});
```

## API Reference

### VectorService Methods

#### `upsert(id: string, text: string, metadata?: Record<string, unknown>)`
Insert or update a document in the vector store.

```typescript
await vectorService.upsert(
  'interview-session-abc123',
  'Discussed Python fundamentals and async programming...',
  {
    userId: 'user-123',
    type: 'interview',
    difficulty: 2,
    tags: ['python', 'async'],
    createdAt: Date.now()
  }
);
```

#### `search(query: string, topK?: number, filter?: SearchFilter)`
Search for similar documents with optional filtering.

```typescript
interface SearchResult {
  id: string;
  text: string;
  score: number;        // 0-1, higher is more similar
  metadata: Record<string, unknown>;
}

const results: SearchResult[] = await vectorService.search(
  'async programming patterns',
  10,
  {
    must: [{ key: 'type', value: 'interview' }],
    must_not: [{ key: 'archived', value: true }]
  }
);
```

#### `delete(id: string)`
Remove a document from the vector store.

```typescript
await vectorService.delete('interview-session-abc123');
```

#### `count()`
Get total number of indexed documents.

```typescript
const total = await vectorService.count();
```

## Metadata Best Practices

### Recommended Metadata Fields

```typescript
// User-centric
{ userId: 'user-123' }
{ orgId: 'org-456' }

// Classification
{ type: 'interview' | 'resume' | 'knowledge_base' }
{ category: 'python' | 'javascript' | 'devops' }
{ status: 'active' | 'archived' | 'draft' }

// Attributes
{ difficulty: 1 | 2 | 3 }     // numeric
{ level: 'beginner' | 'intermediate' | 'advanced' }
{ access: 'public' | 'private' }

// Relationships
{ relatedInterviewId: 'interview-123' }
{ sourceUrl: 'https://...' }

// Timestamps
{ createdAt: 1234567890 }
{ updatedAt: 1234567890 }
```

### Filtering by Timestamp Range

```typescript
const now = Date.now();
const oneWeekAgo = now - 7 * 24 * 60 * 60 * 1000;

const recentDocuments = await vectorService.search('topic', 10, {
  must: [{
    key: 'createdAt',
    range: { gte: oneWeekAgo, lte: now }
  }]
});
```

## Use Cases

### 1. Interview Context Retrieval
Retrieve relevant interview history for a candidate:

```typescript
const contextDocs = await vectorService.search(query, 5, {
  must: [
    { key: 'userId', value: candidateId },
    { key: 'type', value: 'interview' }
  ]
});
```

### 2. Knowledge Base Search
Search public knowledge articles matching user's question:

```typescript
const kbResults = await vectorService.search(userQuestion, 3, {
  must: [
    { key: 'type', value: 'knowledge_base' }
  ],
  must_not: [
    { key: 'status', value: 'archived' }
  ]
});
```

### 3. RAG (Retrieval-Augmented Generation)
Retrieve context for AI agents:

```typescript
const agentContext = await vectorService.search(
  userQuery,
  5,
  {
    must: [
      { key: 'userId', value: userId },
      { key: 'relevance', range: { gte: 0.5 } } // If you score documents
    ]
  }
);
```

## Performance Considerations

- **Qdrant indexes** metadata for fast filtering
- **In-memory fallback** filters sequentially (fine for <10k docs)
- **Large result sets**: Increase `topK` parameter strategically
- **Complex filters**: Minimize `should` conditions for better performance

## Configuration

### Environment Variables

```env
# Required: OpenAI API key for embeddings
OPENAI_API_KEY=sk-...

# Optional: Qdrant vector database URL
# Leave blank to use in-memory fallback
QDRANT_URL=http://qdrant:6333
```

### Vector Dimensions

- **Current**: 1536 (OpenAI text-embedding-3-small)
- **In-memory fallback**: Uses same dimensions
- **Changing dimensions**: Requires recreating Qdrant collection

## Troubleshooting

### "OPENAI_API_KEY is required"
Make sure `OPENAI_API_KEY` is set in your environment.

### Filters return no results
- Verify metadata keys exist in indexed documents
- Check data types (string vs number)
- Test with simpler filter first

### Performance is slow
- Reduce `topK` if not needed
- Simplify filter conditions
- Consider archiving old documents

## Testing

Unit tests verify filtering behavior:

```bash
npm test -- vector.service.test.ts
```

Example test cases cover:
- ✅ Exact match filtering
- ✅ Range filtering
- ✅ Exclusion filtering
- ✅ OR filtering
- ✅ Combined filters
