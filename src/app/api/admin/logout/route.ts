import { getContainer } from '@/server/container';
import { adminLogoutHandler } from '@/server/handlers';

export async function POST(req: Request): Promise<Response> {
  return adminLogoutHandler(req, getContainer());
}
