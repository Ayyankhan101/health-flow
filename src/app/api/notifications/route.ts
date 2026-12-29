import { body, text, userRoute } from "@/lib/server/api";
import { markNotificationsRead } from "@/lib/server/notifications";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return userRoute(request, ["patient", "doctor", "admin"], async (user) => {
    const { shown } = await body(request);
    await markNotificationsRead(user.id, Array.isArray(shown) ? shown.map(text) : []);
  });
}
