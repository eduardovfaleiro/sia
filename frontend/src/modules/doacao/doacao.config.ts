import { connection } from "next/server";
import { pixRecipient } from "@/shared/config";
import type { PixRecipient } from "./doacao.pix";

export async function readPixRecipient(): Promise<PixRecipient> {
  await connection();
  return pixRecipient();
}
