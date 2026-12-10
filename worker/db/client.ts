import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

export const db = (url: string) => drizzle({ client: neon(url) });
