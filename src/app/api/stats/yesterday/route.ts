import { connection } from 'next/server';
import { getContainer } from '@/server/container';
import { statsHandler } from '@/server/handlers';

export async function GET(req: Request): Promise<Response> {
  await connection(); // GET harus dinamis: jangan diprarender saat build
  return statsHandler(req, getContainer());
}
