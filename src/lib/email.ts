import { Resend } from "resend";

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

export async function sendOtpEmail(to: string, otp: string) {
  if (!resend) {
    console.log(`[email:dev] RESEND_API_KEY unset — OTP for ${to} is ${otp} (expires in 10 min)`);
    return;
  }
  await resend.emails.send({
    from: "ALYALearn PH <noreply@alyalearn.ph>",
    to,
    subject: "Your ALYALearn PH password reset code",
    text: `Your one-time code is ${otp}. It expires in 10 minutes.`,
  });
}
