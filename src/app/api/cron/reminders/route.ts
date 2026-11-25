import { getContainer } from '@/server/container';
import { cronRemindersHandler } from '@/server/handlers';

export async function POST(req: Request): Promise<Response> {
  return cronRemindersHandler(req, getContainer());
}
