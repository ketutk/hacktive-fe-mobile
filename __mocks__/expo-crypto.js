let seq = 0;

module.exports = {
  randomUUID: () => `00000000-0000-4000-8000-${String((seq += 1)).padStart(12, '0')}`,
};
