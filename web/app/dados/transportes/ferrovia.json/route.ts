import { mapaFerrovia } from "@/lib/transportes";

export const dynamic = "force-static";

export function GET() {
  return Response.json(mapaFerrovia());
}
