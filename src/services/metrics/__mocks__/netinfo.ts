// Mock @react-native-community/netinfo for unit tests
export const addEventListener = jest.fn(() => () => {});

export default {
  addEventListener,
};

