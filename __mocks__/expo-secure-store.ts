// Keychain giả trong bộ nhớ cho kiểm thử.
const chain = new Map<string, string>();
export const getItemAsync = async (key: string) => chain.get(key) ?? null;
export const setItemAsync = async (key: string, value: string) => void chain.set(key, value);
export const deleteItemAsync = async (key: string) => void chain.delete(key);
