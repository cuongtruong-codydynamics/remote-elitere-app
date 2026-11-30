import { redirect } from "next/navigation";

export default function RootPage() {
  // AppShell sends signed-out visitors on to /login.
  redirect("/dashboard");
}
