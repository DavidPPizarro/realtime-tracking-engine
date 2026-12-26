export type StreamEntry = [entryId: string, fields: string[] | null];

export type PendingEntry = [
  entryId: string,
  consumer: string,
  idleMs: number,
  deliveries: number,
];
