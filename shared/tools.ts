export const TOOLS = [
  { id: 'hammer', name: 'Búa xây' },
  { id: 'trowel', name: 'Bay xây' },
  { id: 'mallet', name: 'Vồ gỗ' },
  { id: 'brush', name: 'Chổi miết mạch' }
] as const;

export type ToolId = typeof TOOLS[number]['id'];
export const isToolId = (value: unknown): value is ToolId => TOOLS.some(tool => tool.id === value);
export const readTool = (value: unknown): ToolId => isToolId(value) ? value : 'hammer';
