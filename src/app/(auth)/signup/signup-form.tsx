"use client";

import { useActionState, useState } from "react";
import { signup } from "@/app/actions/auth";
import { Button, Field, FormMessage, Input, Select } from "@/components/ui";
import { COUNTRIES } from "@/lib/countries";

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, undefined);
  const [showPassword, setShowPassword] = useState(false);
  const fe = state?.fieldErrors;
  return (
    <form action={action} className="mt-6 space-y-4">
      <FormMessage state={state} />
      <Field label="Your name" name="name" errors={fe?.name}>
        <Input id="name" name="name" autoComplete="name" required />
      </Field>
      <Field label="Company name" name="companyName" errors={fe?.companyName}>
        <Input id="companyName" name="companyName" autoComplete="organization" required />
      </Field>
      <Field label="Country" name="countryCode" errors={fe?.countryCode}>
        <Select id="countryCode" name="countryCode" defaultValue="IN" required>
          {COUNTRIES.map((country) => (
            <option key={country.code} value={country.code}>
              {country.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Work email" name="email" errors={fe?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password" name="password" errors={fe?.password} hint="At least 8 characters with a letter and a number">
        <Input
          id="password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          required
        />
      </Field>
      <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
        <input
          type="checkbox"
          checked={showPassword}
          onChange={(e) => setShowPassword(e.target.checked)}
          className="rounded border-slate-300"
        />
        <span>Show password</span>
      </label>
      <div className="space-y-1">
        <label className="flex items-start gap-2 text-sm text-slate-600">
          <input type="checkbox" name="consent" className="mt-0.5 rounded border-slate-300" required />
          <span>
            I agree that LabelForge stores my account and product data to provide this service, as described in the
            privacy policy. I can export or delete my data at any time.
          </span>
        </label>
        {fe?.consent?.map((e) => (
          <p key={e} className="text-xs text-red-600">
            {e}
          </p>
        ))}
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Creating account..." : "Create account"}
      </Button>
    </form>
  );
}
