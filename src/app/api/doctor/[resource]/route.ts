import type { Gender } from "@/db/schema";
import { body, text, userRoute } from "@/lib/server/api";
import { addDoctorDocument, addSlots, updateDoctorProfile } from "@/lib/server/doctors";
import { AppError } from "@/lib/server/errors";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ resource: string }> };

export async function POST(request: Request, context: Context) {
  const { resource } = await context.params;
  return userRoute(request, ["doctor"], async (user) => {
    const data = await body(request);
    if (resource === "slots") {
      await addSlots(user.id, {
        startsAt: new Date(text(data.startsAt)),
        durationMinutes: Number(data.durationMinutes),
        count: Number(data.count ?? 1),
      });
      return;
    }
    if (resource === "documents") {
      await addDoctorDocument(user.id, {
        filename: text(data.filename),
        contentType: text(data.contentType),
        data: text(data.data),
      });
      return;
    }
    if (resource === "profile") {
      const optional = (value: unknown) =>
        typeof value === "string" ? value : undefined;
      const gender = text(data.gender);
      await updateDoctorProfile(user.id, {
        fullName: optional(data.fullName),
        registrationNumber: optional(data.registrationNumber),
        specialty: optional(data.specialty),
        city: optional(data.city),
        qualifications: optional(data.qualifications),
        languages: optional(data.languages),
        yearsExperience:
          data.yearsExperience === undefined ? undefined : Number(data.yearsExperience),
        gender: ["female", "male", "other", "undisclosed"].includes(gender)
          ? (gender as Gender)
          : undefined,
      });
      return;
    }
    throw new AppError("not_found", 404);
  });
}
