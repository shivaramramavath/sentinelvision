export interface ISecretBox {
  encrypt(plain: string): string;
  decrypt(blob: string): string;
}
