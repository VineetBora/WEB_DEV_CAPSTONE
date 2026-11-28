// Shared JSON clean-up: send "id" instead of "_id" and never leak secrets.
export function cleanJson(schema) {
  schema.set('toJSON', {
    versionKey: false,
    transform: (doc, ret) => {
      ret.id = String(ret._id);
      delete ret._id;
      delete ret.password;
      delete ret.refreshTokens;
      return ret;
    },
  });
}
