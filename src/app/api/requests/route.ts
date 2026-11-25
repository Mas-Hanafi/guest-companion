import { getContainer } from '@/server/container';
import { postRequestHandler } from '@/server/handlers';

export async function POST(req: Request): Promise<Response> {
  return postRequestHandler(req, getContainer());
}
