describe('apiClient secureFetch', () => {
  test('should export secureFetch function', () => {
    expect(require('./apiClient').secureFetch).toBeDefined();
  });
});
