import { connection } from 'next/server';
import { getContainer } from '@/server/container';
import { getStatusHandler } from '@/server/handlers';

export async function GET(_req: Request, ctx: RouteContext<'/api/requests/[id]'>): Promise<Response> {
  await connection(); // GET harus dinamis: jangan diprarender saat build
  const { id } = await ctx.params;
  return getStatusHandler(id, getContainer());
}
