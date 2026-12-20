export const logger = {
  info(message: string): void {
    console.log(message);
  },
  warn(message: string): void {
    console.warn(message);
  },
  error(...args: unknown[]): void {
    console.error(...args);
  },
};
