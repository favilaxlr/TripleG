import crypto from "crypto";
import type { Request, Response } from "express";
import Stripe from "stripe";
import { env } from "../config/env";
import { User, type ISavedPaymentMethod } from "../models/User";

const ALLOWED_BRANDS = [
  "visa",
  "mastercard",
  "amex",
  "discover",
  "diners",
  "jcb",
  "unionpay",
  "card",
] as const;

let stripeClient: Stripe | null = null;

function getStripe(): Stripe | null {
  if (!env.stripeSecretKey) return null;
  if (!stripeClient) {
    stripeClient = new Stripe(env.stripeSecretKey);
  }
  return stripeClient;
}

function getPaymentMode(): "stripe" | "sandbox" {
  return env.stripeSecretKey ? "stripe" : "sandbox";
}

async function ensureStripeCustomer(userId: string): Promise<string> {
  const stripe = getStripe();
  if (!stripe) {
    throw Object.assign(new Error("Stripe is not configured"), { status: 500 });
  }
  const user = await User.findById(userId);
  if (!user) {
    throw Object.assign(new Error("User not found"), { status: 404 });
  }
  if (user.stripeCustomerId) {
    return user.stripeCustomerId;
  }
  const customer = await stripe.customers.create({
    email: user.email,
    name: user.name,
    phone: user.phone,
    metadata: { userId: user._id.toString() },
  });
  user.stripeCustomerId = customer.id;
  await user.save();
  return customer.id;
}

export async function getPaymentConfig(
  _req: Request,
  res: Response
): Promise<void> {
  const mode = getPaymentMode();
  res.json({
    mode,
    publishableKey:
      mode === "stripe" && env.stripePublishableKey
        ? env.stripePublishableKey
        : null,
  });
}

export async function listPaymentMethods(
  req: Request,
  res: Response
): Promise<void> {
  const targetUserId =
    req.user!.role === "ADMIN" && typeof req.query.clientId === "string"
      ? req.query.clientId
      : req.user!.id;

  const user = await User.findById(targetUserId).select("savedPaymentMethods");
  if (!user) {
    res.status(404).json({ message: "User not found" });
    return;
  }

  res.json({
    mode: getPaymentMode(),
    methods: user.savedPaymentMethods || [],
  });
}

export async function createSetupIntent(
  req: Request,
  res: Response
): Promise<void> {
  const mode = getPaymentMode();

  if (mode === "stripe") {
    const stripe = getStripe()!;
    const customerId = await ensureStripeCustomer(req.user!.id);
    const setupIntent = await stripe.setupIntents.create({
      customer: customerId,
      automatic_payment_methods: { enabled: true },
      usage: "off_session",
    });

    res.status(201).json({
      mode: "stripe",
      clientSecret: setupIntent.client_secret,
      customerId,
    });
    return;
  }

  // Safe development sandbox token (no raw card data is ever sent or stored)
  const sandboxId = crypto.randomBytes(12).toString("hex");
  res.status(201).json({
    mode: "sandbox",
    clientSecret: `seti_sandbox_${sandboxId}`,
    customerId: `cus_sandbox_${req.user!.id}`,
  });
}

export async function confirmPaymentMethod(
  req: Request,
  res: Response
): Promise<void> {
  const user = await User.findById(req.user!.id);
  if (!user) {
    res.status(404).json({ message: "User not found" });
    return;
  }

  // Reject any accidental attempt to send raw card numbers or CVV/CVC
  if (
    req.body.cardNumber !== undefined ||
    req.body.number !== undefined ||
    req.body.cvc !== undefined ||
    req.body.cvv !== undefined
  ) {
    res.status(400).json({
      message:
        "Raw card numbers or CVC must never be sent to the API. Use tokenized payment methods only.",
    });
    return;
  }

  const mode = getPaymentMode();
  const makeDefault =
    Boolean(req.body.setDefault) || user.savedPaymentMethods.length === 0;

  let newMethod: ISavedPaymentMethod;

  if (mode === "stripe") {
    const stripe = getStripe()!;
    const { paymentMethodId, holderName } = req.body;
    if (!paymentMethodId || typeof paymentMethodId !== "string") {
      res.status(400).json({ message: "paymentMethodId is required" });
      return;
    }

    const customerId = await ensureStripeCustomer(user._id.toString());
    const pm = await stripe.paymentMethods.retrieve(paymentMethodId);
    if (pm.type !== "card" || !pm.card) {
      res.status(400).json({ message: "Only card payment methods are supported" });
      return;
    }

    if (pm.customer && pm.customer !== customerId) {
      res.status(403).json({ message: "Payment method belongs to another customer" });
      return;
    }
    if (!pm.customer) {
      await stripe.paymentMethods.attach(paymentMethodId, {
        customer: customerId,
      });
    }

    if (makeDefault) {
      await stripe.customers.update(customerId, {
        invoice_settings: { default_payment_method: paymentMethodId },
      });
    }

    newMethod = {
      provider: "stripe",
      paymentMethodId: pm.id,
      brand: (pm.card.brand || "card").toLowerCase(),
      last4: pm.card.last4,
      expMonth: pm.card.exp_month,
      expYear: pm.card.exp_year,
      holderName:
        (typeof holderName === "string" && holderName.trim()) ||
        pm.billing_details?.name ||
        user.name,
      isDefault: makeDefault,
      createdAt: new Date(),
    };
  } else {
    const { brand, last4, expMonth, expYear, holderName } = req.body;
    const normalizedBrand = String(brand || "card").trim().toLowerCase();
    const safeBrand = ALLOWED_BRANDS.includes(
      normalizedBrand as (typeof ALLOWED_BRANDS)[number]
    )
      ? normalizedBrand
      : "card";

    const cleanLast4 = String(last4 || "").trim();
    if (!/^\d{4}$/.test(cleanLast4)) {
      res.status(400).json({ message: "last4 must be exactly 4 digits" });
      return;
    }

    const month = Number(expMonth);
    const year = Number(expYear);
    const currentYear = new Date().getFullYear();
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      res.status(400).json({ message: "expMonth must be between 1 and 12" });
      return;
    }
    if (!Number.isInteger(year) || year < currentYear || year > currentYear + 25) {
      res.status(400).json({ message: "Invalid expYear" });
      return;
    }

    newMethod = {
      provider: "sandbox",
      paymentMethodId: `pm_sandbox_${crypto.randomBytes(10).toString("hex")}`,
      brand: safeBrand,
      last4: cleanLast4,
      expMonth: month,
      expYear: year,
      holderName:
        (typeof holderName === "string" && holderName.trim()) || user.name,
      isDefault: makeDefault,
      createdAt: new Date(),
    };
  }

  const existingIndex = user.savedPaymentMethods.findIndex(
    (m) => m.paymentMethodId === newMethod.paymentMethodId
  );

  if (makeDefault) {
    for (const m of user.savedPaymentMethods) {
      m.isDefault = false;
    }
  }

  if (existingIndex >= 0) {
    user.savedPaymentMethods[existingIndex] = newMethod;
  } else {
    user.savedPaymentMethods.push(newMethod);
  }

  await user.save();

  res.status(201).json({
    method: newMethod,
    methods: user.savedPaymentMethods,
  });
}

export async function setDefaultPaymentMethod(
  req: Request,
  res: Response
): Promise<void> {
  const paymentMethodId = String(req.params.paymentMethodId);
  const user = await User.findById(req.user!.id);
  if (!user) {
    res.status(404).json({ message: "User not found" });
    return;
  }

  const found = user.savedPaymentMethods.find(
    (m) => m.paymentMethodId === paymentMethodId
  );
  if (!found) {
    res.status(404).json({ message: "Payment method not found" });
    return;
  }

  for (const m of user.savedPaymentMethods) {
    m.isDefault = m.paymentMethodId === paymentMethodId;
  }

  if (found.provider === "stripe" && user.stripeCustomerId) {
    const stripe = getStripe();
    if (stripe) {
      await stripe.customers.update(user.stripeCustomerId, {
        invoice_settings: { default_payment_method: paymentMethodId },
      });
    }
  }

  await user.save();
  res.json({ methods: user.savedPaymentMethods });
}

export async function deletePaymentMethod(
  req: Request,
  res: Response
): Promise<void> {
  const paymentMethodId = String(req.params.paymentMethodId);
  const user = await User.findById(req.user!.id);
  if (!user) {
    res.status(404).json({ message: "User not found" });
    return;
  }

  const idx = user.savedPaymentMethods.findIndex(
    (m) => m.paymentMethodId === paymentMethodId
  );
  if (idx < 0) {
    res.status(404).json({ message: "Payment method not found" });
    return;
  }

  const [removed] = user.savedPaymentMethods.splice(idx, 1);

  if (removed.provider === "stripe") {
    const stripe = getStripe();
    if (stripe) {
      try {
        await stripe.paymentMethods.detach(paymentMethodId);
      } catch {
        // Ignore if already detached in Stripe
      }
    }
  }

  if (removed.isDefault && user.savedPaymentMethods.length > 0) {
    user.savedPaymentMethods[0].isDefault = true;
  }

  await user.save();
  res.json({ methods: user.savedPaymentMethods });
}
