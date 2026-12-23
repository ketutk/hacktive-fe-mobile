// Dimuat lewat `setupFilesAfterEnv`: penyimpanan aman palsu dikosongkan supaya test tidak saling memengaruhi.
afterEach(() => {
  require('expo-secure-store').__items.clear();
});
