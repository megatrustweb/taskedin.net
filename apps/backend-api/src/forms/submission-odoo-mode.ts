// A local outcome must never look like a live CRM receipt outside the Odoo log.
export const simulationCount = {
  select: { odooLogs: { where: { simulation: true } } }
} as const;

export function withOdooMode<T extends { _count: { odooLogs: number } }>(row: T) {
  const { _count, ...item } = row;
  return { ...item, odooSimulation: _count.odooLogs > 0 };
}
