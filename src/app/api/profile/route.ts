import { body, text, userRoute } from "@/lib/server/api";
import { updatePatientProfile } from "@/lib/server/profile";

export const dynamic = "force-dynamic";

export async function PUT(request: Request) {
  return userRoute(request, ["patient"], async (user) => {
    const data = await body(request);
    await updatePatientProfile(user.id, {
      fullName: text(data.fullName),
      email: text(data.email),
      mobile: text(data.mobile),
      dateOfBirth: text(data.dateOfBirth),
      gender: text(data.gender),
      knownConditions: text(data.knownConditions),
    });
  });
}
