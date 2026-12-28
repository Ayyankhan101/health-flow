import { body, text, userRoute } from "@/lib/server/api";
import { startIntake } from "@/lib/server/intake";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return userRoute(request, ["patient"], async (user) => {
    const data = await body(request);
    return startIntake(user.id, {
      description: text(data.description),
      locale: text(data.locale),
      appointmentId: text(data.appointmentId),
      specialty: text(data.specialty),
      replaces: text(data.replaces),
    });
  });
}
