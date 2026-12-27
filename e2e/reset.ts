import "./env";
import { closeDatabase, resetDatabase } from "@/db/testing";

export default async function reset() {
  await resetDatabase();
  await closeDatabase();
}
