import { userRoute } from "@/lib/server/api";
import { removeSlot } from "@/lib/server/doctors";

export const dynamic = "force-dynamic";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return userRoute(request, ["doctor"], (user) => removeSlot(user.id, id));
}
