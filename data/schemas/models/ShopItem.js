import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const ShopItemSchema = new Schema(
  {
    guildId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    imageUrl: { type: String, default: null },

    price: { type: Number, required: true, min: 0 },
    stock: { type: Number, default: null }, // null = unlimited
    type: {
      type: String,
      enum: ['role', 'custom'],
      default: 'custom',
    },

    roleId: { type: String, default: null },
    roleDuration: { type: Number, default: null }, // ms; null = permanent
    perks: { type: Schema.Types.Mixed, default: {} },

    enabled: { type: Boolean, default: true },
    position: { type: Number, default: 0 },
  },
  { timestamps: true, minimize: false },
);

ShopItemSchema.index({ guildId: 1, position: 1 });
ShopItemSchema.index({ guildId: 1, name: 1 }, { unique: true });

export const ShopItem = model('ShopItem', ShopItemSchema);