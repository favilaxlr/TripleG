import crypto from "crypto";
import type { Request, Response } from "express";
import { Statement } from "../models/Statement";

export async function createStatement(req: Request, res: Response): Promise<void> {
  if (
    req.body.cardNumber !== undefined ||
    req.body.number !== undefined ||
    req.body.cvc !== undefined ||
    req.body.cvv !== undefined
  ) {
    res.status(400).json({
      message: "No se acepta el número completo ni el código de la tarjeta.",
    });
    return;
  }

  const token = crypto.randomBytes(16).toString("hex");
  const statement = await Statement.create({
    token,
    clientName: req.body.clientName,
    clientEmail: req.body.clientEmail,
    clientPhone: req.body.clientPhone,
    address: req.body.address,
    planName: req.body.planName,
    amountCents: req.body.amountCents,
    brand: req.body.brand,
    last4: req.body.last4,
    quoteId: req.body.quoteId || undefined,
  });

  res.status(201).json({ statement: toDto(statement) });
}

export async function getStatement(req: Request, res: Response): Promise<void> {
  const statement = await Statement.findOne({ token: String(req.params.token) });
  if (!statement) {
    res.status(404).json({ message: "No encontramos este estado de cuenta." });
    return;
  }
  res.json({ statement: toDto(statement) });
}

function toDto(statement: {
  token: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  address: string;
  planName: string;
  amountCents: number;
  brand: string;
  last4: string;
  createdAt: Date;
}) {
  return {
    token: statement.token,
    clientName: statement.clientName,
    clientEmail: statement.clientEmail,
    clientPhone: statement.clientPhone,
    address: statement.address,
    planName: statement.planName,
    amountCents: statement.amountCents,
    brand: statement.brand,
    last4: statement.last4,
    createdAt: statement.createdAt,
  };
}
