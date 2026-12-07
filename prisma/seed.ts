// First admin + starter FAQs. Safe to re-run.
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { hashPassword } from "../src/lib/password";

try {
  process.loadEnvFile(); // tsx does not read .env by itself
} catch {
  // no .env file: variables come from the environment
}

const env = z
  .object({
    ADMIN_EMAIL: z.string().trim().toLowerCase().email(),
    ADMIN_PASSWORD: z.string().min(12),
  })
  .parse(process.env);

// Nothing here may state business facts (hours, prices, address) or promise outcomes or visa approval.
const faqs = [
  {
    language: "en",
    question: "Can you tell me what my symptoms mean or which medicine to take?",
    answer: "I cannot give medical advice. I can book a consultation so a qualified doctor can help you. In an emergency, please call 112 or go to the nearest hospital.",
  },
  {
    language: "hi",
    question: "क्या आप मेरे लक्षण समझा सकते हैं या दवा बता सकते हैं?",
    answer: "मैं चिकित्सीय सलाह नहीं दे सकती। मैं आपके लिए डॉक्टर के साथ परामर्श बुक कर सकती हूँ। आपात स्थिति में कृपया 112 पर कॉल करें या नज़दीकी अस्पताल जाएँ।",
  },
  {
    language: "en",
    question: "How much will my treatment cost?",
    answer: "The cost depends on your medical case. I can note your requirements so our team can contact you with details.",
  },
  {
    language: "hi",
    question: "मेरे इलाज में कितना खर्च आएगा?",
    answer: "खर्च आपके मेडिकल केस पर निर्भर करता है। मैं आपकी ज़रूरतें नोट कर सकती हूँ ताकि हमारी टीम आपसे संपर्क करे।",
  },
  {
    language: "en",
    question: "Can you help with a medical visa?",
    answer: "Our team can explain what is usually needed for a medical visa. The decision is made by the authorities, so approval cannot be guaranteed.",
  },
  {
    language: "hi",
    question: "क्या आप मेडिकल वीज़ा में मदद कर सकते हैं?",
    answer: "हमारी टीम बता सकती है कि मेडिकल वीज़ा के लिए आम तौर पर क्या चाहिए। निर्णय अधिकारी लेते हैं, इसलिए मंज़ूरी की गारंटी नहीं दी जा सकती।",
  },
];

const db = new PrismaClient();
try {
  // update: {} so a re-run never resets an existing admin's password
  await db.user.upsert({
    where: { email: env.ADMIN_EMAIL },
    update: {},
    create: { email: env.ADMIN_EMAIL, passwordHash: hashPassword(env.ADMIN_PASSWORD) },
  });
  await db.service.upsert({ where: { name: "General consultation" }, update: {}, create: { name: "General consultation", description: "First consultation with a doctor", durationMin: 30 } });
  if ((await db.faq.count()) === 0) await db.faq.createMany({ data: faqs });
  console.log("Seed complete.");
} finally {
  await db.$disconnect();
}
