import { userRoute } from "@/lib/server/api";
import { markNotificationsRead } from "@/lib/server/notifications";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return userRoute(request, ["patient", "doctor", "admin"], (user) =>
    markNotificationsRead(user.id),
  );
}
