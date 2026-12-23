export function fromEntries<
  const T extends readonly (readonly [PropertyKey, unknown])[],
>(entries: T) {
  return Object.fromEntries(entries) as unknown as {
    [K in T[number] as K[0]]: K[1];
  };
}

export function objectKeys<T extends object>(obj: T): Array<keyof T> {
  return Object.keys(obj) as Array<keyof T>;
}

export function objectEntries<T extends object>(
  obj: T,
): Array<{ [K in keyof T]-?: [K, T[K]] }[keyof T]> {
  return Object.entries(obj) as Array<{ [K in keyof T]-?: [K, T[K]] }[keyof T]>;
}

export function mapValues<T extends object, U>(
  obj: T,
  fn: (value: T[keyof T], key: keyof T) => U,
): { [K in keyof T]: U } {
  const result = {} as { [K in keyof T]: U };
  for (const key of objectKeys(obj)) {
    result[key] = fn(obj[key], key);
  }
  return result;
}

export function includes<T extends U, U>(coll: readonly T[], el: U): el is T {
  return coll.includes(el as T);
}
