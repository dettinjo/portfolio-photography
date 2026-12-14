"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Instagram, CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { motion } from "framer-motion";
import { trackUmamiEvent } from "@/lib/umami";

export function ContactSection({
  defaultMessage = "",
  headingLevel = "h2",
}: {
  defaultMessage?: string;
  headingLevel?: "h1" | "h2";
} = {}) {
  const Heading = headingLevel;
  // --- THIS IS THE DEFINITIVE FIX ---
  // We specify the full path to the translations, including the namespace.
  const t = useTranslations("photography.PhotoContactSection");

  const [submissionStatus, setSubmissionStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmissionStatus("submitting");
    const form = event.currentTarget;
    const body = {
      name: (form.elements.namedItem("name") as HTMLInputElement).value,
      email: (form.elements.namedItem("email") as HTMLInputElement).value,
      message: (form.elements.namedItem("message") as HTMLTextAreaElement).value,
      website: (form.elements.namedItem("website") as HTMLInputElement).value,
    };

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (response.ok) {
        setSubmissionStatus("success");
        trackUmamiEvent("contact_form_result", { status: "success", form: "contact" });
      } else {
        setSubmissionStatus("error");
        trackUmamiEvent("contact_form_result", { status: "error", form: "contact" });
      }
    } catch (error) {
      console.error("Form submission error:", error);
      setSubmissionStatus("error");
      trackUmamiEvent("contact_form_result", { status: "error", form: "contact" });
    }
  };

  return (
    <section id="kontakt">
      <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-2">
        <motion.div
          initial={{ opacity: 0, x: -50 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <Heading className="display display-xl text-7xl lowercase sm:text-8xl">{t("title")}</Heading>
          <p className="mt-4 text-lg leading-8 text-muted-foreground">
            {t("subtitle")}
          </p>
          <div className="mt-8">
            <p className="text-sm text-muted-foreground mb-2">
              {t("socials_text")}
            </p>
            <Button asChild variant="secondary">
              <a
                href={`https://instagram.com/${process.env.NEXT_PUBLIC_INSTAGRAM_USERNAME}`}
                target="_blank"
                rel="noopener noreferrer"
                data-umami-event="instagram_link_clicked"
              >
                <Instagram className="mr-2 h-4 w-4" />@
                {process.env.NEXT_PUBLIC_INSTAGRAM_USERNAME}
              </a>
            </Button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 50 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          {submissionStatus === "success" ? (
            <div className="flex flex-col items-center justify-center rounded-lg border-2 border-foreground p-8 text-center h-[380px]">
              <CheckCircle2 className="h-16 w-16 text-green-500 mb-4" />
              <h3 className="text-2xl font-bold">{t("success_title")}</h3>
              <p className="text-muted-foreground mt-2">
                {t("success_message")}
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="relative space-y-4">
              {/* Honeypot — hidden from people, filled in by naive bots */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="absolute -left-[9999px] h-0 w-0 opacity-0"
              />
              <div className="grid w-full items-center gap-1.5">
                <Label htmlFor="name">{t("form_name")}</Label>
                <Input
                  type="text"
                  id="name"
                  name="name"
                  placeholder={t("form_name_placeholder")}
                  required
                />
              </div>
              <div className="grid w-full items-center gap-1.5">
                <Label htmlFor="email">{t("form_email")}</Label>
                <Input
                  type="email"
                  id="email"
                  name="email"
                  placeholder={t("form_email_placeholder")}
                  required
                />
              </div>
              <div className="grid w-full items-center gap-1.5">
                <Label htmlFor="message">{t("form_message")}</Label>
                <Textarea
                  id="message"
                  name="message"
                  placeholder={t("form_message_placeholder")}
                  defaultValue={defaultMessage}
                  className="min-h-[100px]"
                  required
                />
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={submissionStatus === "submitting"}
                data-umami-event="contact_form_submit"
              >
                {submissionStatus === "submitting"
                  ? t("form_submitting")
                  : t("form_submit")}
              </Button>
              {submissionStatus === "error" && (
                <p className="text-sm text-red-500 text-center">
                  {t("error_message")}
                </p>
              )}
            </form>
          )}
        </motion.div>
      </div>
    </section>
  );
}
