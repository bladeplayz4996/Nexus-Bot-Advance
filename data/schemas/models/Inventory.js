import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const InventoryItemSchema = new Schema(
  {
    itemId: { type: Schema.Types.ObjectId, ref: 'ShopItem', required: true },
    name: { type: String, required: true },
    quantity: { type: Number, default: 1, min: 0 },
    expiresAt: { type: Date, default: null },
    active: { type: Boolean, default: false },
    acquiredAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const InventorySchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    items: { type: [InventoryItemSchema], default: [] },
  },
  { timestamps: true, minimize: false },
);

InventorySchema.index({ guildId: 1, userId: 1 }, { unique: true });

export const Inventory = model('Inventory', InventorySchema);