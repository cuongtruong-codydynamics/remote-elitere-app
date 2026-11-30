"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/BrandLogo";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function SignupPage() {
  const { signup, user, hydrated } = useStore();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (hydrated && user) router.replace("/home");
  }, [hydrated, user, router]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = signup(name, email, password);
    if (!result.ok) {
      setError(result.error || "Could not sign up.");
      return;
    }
    router.push("/home");
  };

  return (
    <div className="flex min-h-screen items-center justify-center app-bg px-4 py-10">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-8 flex justify-center">
          <BrandLogo size="lg" tagline="Secure remote access" />
        </div>
        <div className="glass-strong rounded-[28px] p-6 sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
            Create your account
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
            Sign up to manage devices and start remote sessions.
          </p>
          <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit}>
            <Input
              label="Full name"
              placeholder="Rachel Nguyen"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
            />
            <Input
              label="Email"
              type="email"
              placeholder="rachel@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
            <Input
              label="Password"
              type="password"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              error={error}
            />
            <Button type="submit" size="lg" className="w-full mt-1">
              Sign up
            </Button>
          </form>
          <p className="mt-5 text-center text-sm text-[var(--muted)]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-[var(--accent)] hover:underline"
            >
              Log in
            </Link>
          </p>
        </div>
        <p className="mt-5 text-center text-xs text-[var(--muted)]">
          <Link href="/setup" className="hover:text-[var(--accent)]">
            ← Back to setup
          </Link>
        </p>
      </div>
    </div>
  );
}
