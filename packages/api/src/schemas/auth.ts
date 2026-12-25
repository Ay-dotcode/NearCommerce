import { z } from "zod";

// Emails are stored trimmed and lowercase, so every endpoint that looks one up must normalise
// it the same way. Otherwise "Joe@Example.com" registers fine but can't log in or get emails.
const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(255, "Email address is too long")
  .email("Invalid email address");

// bcrypt only reads the first 72 bytes of a password, so anything longer would silently be
// cut; capping it keeps what the user typed and what is checked the same.
const NewPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters");

export const RegisterSchema = z
  .object({
    email: EmailSchema,
    password: NewPasswordSchema,
    full_name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(100, "Full name must be at most 100 characters"),
    role: z.enum(["CUSTOMER", "STORE_OWNER"]).default("CUSTOMER"),
  })
  .strict();

export const VerifyEmailSchema = z.object({
  token: z.string().min(1, "Verification token is required"),
});

export const ResendVerificationSchema = z.object({
  email: EmailSchema,
});

export const ForgotPasswordSchema = z.object({
  email: EmailSchema,
});

export const ResetPasswordSchema = z.object({
  token: z.string().min(1, "Reset token is required"),
  new_password: NewPasswordSchema,
});

export const LoginSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1, "Password is required").max(1024),
});

// Sign in or sign up with a Google ID token (the "credential" the Google button hands the app).
// `role` only matters when no account exists yet: an existing account keeps its own role.
export const GoogleAuthSchema = z
  .object({
    id_token: z.string().min(1, "Google credential is required").max(8192),
    role: z.enum(["CUSTOMER", "STORE_OWNER"]).default("CUSTOMER"),
  })
  .strict();

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type VerifyEmailInput = z.infer<typeof VerifyEmailSchema>;
export type ResendVerificationInput = z.infer<typeof ResendVerificationSchema>;
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type GoogleAuthInput = z.infer<typeof GoogleAuthSchema>;

export const RefreshTokenSchema = z.object({
  refresh_token: z.string().min(1, "Refresh token is required").max(512),
});

export const LogoutSchema = RefreshTokenSchema;

export type RefreshTokenInput = z.infer<typeof RefreshTokenSchema>;
