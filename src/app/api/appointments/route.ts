import { body, text, userRoute } from "@/lib/server/api";
import { bookAppointment } from "@/lib/server/appointments";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return userRoute(request, ["patient"], async (user) => {
    const data = await body(request);
    return bookAppointment(user.id, {
      slotId: text(data.slotId),
      submissionId: text(data.submissionId) || null,
    });
  });
}
