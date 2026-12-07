import mongoose, { Document, Schema } from 'mongoose';

export interface IAddress {
  label: string;
  line1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface ICustomer extends Document {
  name: string;
  email: string;
  phone: string;
  userId?: mongoose.Types.ObjectId;
  addresses: IAddress[];
  tags: string[];
  totalOrders: number;
  totalSpent: number;
  isActive: boolean;
}

const addressSchema = new Schema<IAddress>(
  {
    label: { type: String, default: 'Home' },
    line1: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, default: 'US' },
  },
  { _id: false },
);

const customerSchema = new Schema<ICustomer>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    addresses: { type: [addressSchema], default: [] },
    tags: { type: [String], default: [] },
    totalOrders: { type: Number, default: 0, min: 0 },
    totalSpent: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

customerSchema.index({ name: 1 });

export const Customer = (mongoose.models.Customer as unknown as mongoose.Model<ICustomer>) ?? mongoose.model<ICustomer>('Customer', customerSchema);
