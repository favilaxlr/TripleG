import { Schema, model, type Model } from "mongoose";

interface ICounter {
  key: string;
  seq: number;
}

const counterSchema = new Schema<ICounter>({
  key: { type: String, required: true, unique: true },
  seq: { type: Number, required: true, default: 0 },
});

export const Counter: Model<ICounter> = model<ICounter>("Counter", counterSchema);
