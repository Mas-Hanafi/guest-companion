import { getContainer } from '@/server/container';
import { adminLoginHandler } from '@/server/handlers';

export async function POST(req: Request): Promise<Response> {
  return adminLoginHandler(req, getContainer());
}
