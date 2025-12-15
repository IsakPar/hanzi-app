// Mock expo-crypto for unit tests
let counter = 0;

export const randomUUID = jest.fn(() => {
  counter++;
  return `mock-uuid-${counter}-${Date.now()}`;
});

export default { randomUUID };

