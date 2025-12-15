// Mock @react-native-async-storage/async-storage for unit tests
const storage = new Map<string, string>();

export const getItem = jest.fn((key: string) => {
  return Promise.resolve(storage.get(key) ?? null);
});

export const setItem = jest.fn((key: string, value: string) => {
  storage.set(key, value);
  return Promise.resolve();
});

export const removeItem = jest.fn((key: string) => {
  storage.delete(key);
  return Promise.resolve();
});

export const clear = jest.fn(() => {
  storage.clear();
  return Promise.resolve();
});

export default {
  getItem,
  setItem,
  removeItem,
  clear,
};

