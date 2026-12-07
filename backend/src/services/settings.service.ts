import { AppSettings } from '../models/AppSettings.js';

const DEFAULT_KEY = 'app';

function stripMeta(obj: Record<string, unknown>) {
  const { _id, key, ...rest } = obj;
  void _id;
  void key;
  return rest;
}

export async function getSettings() {
  let doc = await AppSettings.findOne({ key: DEFAULT_KEY });
  if (!doc) {
    doc = await AppSettings.create({ key: DEFAULT_KEY });
  }
  return stripMeta(doc.toObject() as unknown as Record<string, unknown>);
}

export async function updateSettings(patch: Record<string, unknown>) {
  const doc = await AppSettings.findOneAndUpdate(
    { key: DEFAULT_KEY },
    { $set: flatten(patch) },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
  return stripMeta(doc!.toObject() as unknown as Record<string, unknown>);
}

function flatten(obj: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      Object.assign(out, flatten(v as Record<string, unknown>, key));
    } else {
      out[key] = v;
    }
  }
  return out;
}
