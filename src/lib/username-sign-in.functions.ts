import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { signInByUsername } from "./username-sign-in.server";

export const signInWithUsername = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ username: z.string().min(1).max(64), password: z.string().min(1).max(200) }).parse(d),
  )
  .handler(async ({ data }) => signInByUsername(data.username, data.password));
