/** Plain text of a Contentful Rich Text document (paragraphs joined by a space), e.g. the course `short` field. */
export function richTextPlain(doc: any): string {
  const walk = (node: any): string =>
    typeof node?.value === 'string' ? node.value
      : Array.isArray(node?.content) ? node.content.map(walk).join(node.nodeType === 'document' ? ' ' : '') : '';
  return walk(doc?.json ?? doc).replace(/\s+/g, ' ').trim();
}
