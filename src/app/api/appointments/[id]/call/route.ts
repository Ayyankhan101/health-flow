import { body, text, userRoute } from "@/lib/server/api";
import { readSignals, sendSignal } from "@/lib/server/call";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  const after = Number(new URL(request.url).searchParams.get("after") ?? 0);
  return userRoute(request, ["patient", "doctor"], async (user) => ({
    signals: await readSignals(user, id, after),
  }));
}

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  return userRoute(request, ["patient", "doctor"], async (user) => {
    const data = await body(request);
    return sendSignal(user, id, { kind: text(data.kind), payload: data.payload });
  });
}
